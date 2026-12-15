import VisitorHit from "../models/VisitorHit.js";
import Otp from "../models/otp.js";
import PreOrderLead from "../models/PreOrderLead.js";
import Order from "../models/Order.js";
import User from "../models/user.js";

/**
 * Record a visitor hit (with deduplication per session per day)
 * POST /api/analytics/track-visitor
 */
export const trackVisitor = async (req, res) => {
  try {
    const {
      sessionId,
      utmSource,
      utmMedium,
      utmCampaign,
      utmTerm,
      utmContent,
      promo,
      landingPage,
      referrer,
    } = req.body;

    if (!sessionId) {
      return res.status(400).json({ success: false, message: "sessionId is required" });
    }

    // Skip tracking for admin and api routes
    const rawLanding = String(landingPage || "/").trim();
    const normalizedLanding = rawLanding.toLowerCase();
    if (
      normalizedLanding === "/admin" ||
      normalizedLanding.startsWith("/admin/") ||
      normalizedLanding.startsWith("/api/") ||
      normalizedLanding.includes("/admin")
    ) {
      return res.status(200).json({ success: true, recorded: false, skipped: true, reason: "admin_route_ignored" });
    }

    const todayDateKey = new Date().toISOString().slice(0, 10); // YYYY-MM-DD
    const clientIp = req.headers["x-forwarded-for"] || req.socket?.remoteAddress || "";
    const userAgent = req.headers["user-agent"] || "";

    const cleanSource = (utmSource && String(utmSource).trim()) ? String(utmSource).trim() : "Direct";
    const cleanCampaign = (utmCampaign && String(utmCampaign).trim()) ? String(utmCampaign).trim() : "";
    const cleanMedium = (utmMedium && String(utmMedium).trim()) ? String(utmMedium).trim() : "";

    // Upsert so same session on the same day is counted once, but updates latest campaign if user arrived via a new ad
    const doc = await VisitorHit.findOneAndUpdate(
      { sessionId, dateKey: todayDateKey },
      {
        $set: {
          utmSource: cleanSource,
          utmMedium: cleanMedium,
          utmCampaign: cleanCampaign,
          utmTerm: utmTerm ? String(utmTerm).trim() : "",
          utmContent: utmContent ? String(utmContent).trim() : "",
          promo: promo ? String(promo).trim() : "",
          landingPage: landingPage ? String(landingPage).trim() : "/",
          referrer: referrer ? String(referrer).trim() : "",
          ipAddress: Array.isArray(clientIp) ? clientIp[0] : String(clientIp).split(",")[0].trim(),
          userAgent: String(userAgent).slice(0, 255),
        },
        $setOnInsert: {
          sessionId,
          dateKey: todayDateKey,
        },
      },
      { upsert: true, returnDocument: 'after', setDefaultsOnInsert: true }
    );

    return res.status(200).json({ success: true, recorded: true, id: doc._id });
  } catch (error) {
    // Non-blocking for client analytics
    console.warn("[analytics.controller] Error recording visitor:", error.message);
    return res.status(200).json({ success: false, error: error.message });
  }
};

/**
 * Helper to build continuous date range list (YYYY-MM-DD)
 */
const getDatesArray = (startStr, endStr) => {
  const dates = [];
  const start = new Date(startStr);
  const end = new Date(endStr);
  const cur = new Date(start);
  while (cur <= end) {
    dates.push(cur.toISOString().slice(0, 10));
    cur.setDate(cur.getDate() + 1);
  }
  return dates;
};

const formatLabel = (dateStr) => {
  try {
    const parts = dateStr.split("-");
    if (parts.length < 3) return dateStr;
    const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
    const m = parseInt(parts[1], 10);
    const d = parseInt(parts[2], 10);
    return `${d} ${months[m - 1] || ""}`;
  } catch {
    return dateStr;
  }
};

const mapTrendToDates = (rawList, dates) => {
  const map = {};
  for (const item of rawList) {
    if (item._id) map[item._id] = item.count;
  }
  return dates.map((d) => ({
    date: d,
    label: formatLabel(d),
    count: map[d] || 0,
  }));
};

/**
 * Get aggregated visitor analytics & 4 dashboard graph metrics
 * GET /api/analytics/visitor-stats?startDate=YYYY-MM-DD&endDate=YYYY-MM-DD
 */
export const getVisitorStats = async (req, res) => {
  try {
    const { startDate, endDate } = req.query;

    const todayDateKey = new Date().toISOString().slice(0, 10);
    const todayStart = new Date(todayDateKey + "T00:00:00.000+05:30");
    const todayEnd = new Date(todayDateKey + "T23:59:59.999+05:30");

    // Determine effective date range for graphs
    let effectiveStartDate = startDate ? String(startDate).trim() : "";
    let effectiveEndDate = endDate ? String(endDate).trim() : "";

    // Default to last 14 days if no date filter specified
    if (!effectiveStartDate || !effectiveEndDate) {
      const past14 = new Date();
      past14.setDate(past14.getDate() - 13);
      effectiveStartDate = effectiveStartDate || past14.toISOString().slice(0, 10);
      effectiveEndDate = effectiveEndDate || todayDateKey;
    }

    const continuousDates = getDatesArray(effectiveStartDate, effectiveEndDate);

    // 1. WEBSITE VIEWS (VisitorHit) - Exclude internal admin portal visits
    const nonAdminPageFilter = {
      $or: [
        { landingPage: { $exists: false } },
        { landingPage: null },
        { landingPage: { $not: /^\/?admin/i } }
      ]
    };

    const visitorMatch = { ...nonAdminPageFilter };
    if (startDate && endDate) {
      visitorMatch.dateKey = { $gte: String(startDate).trim(), $lte: String(endDate).trim() };
    } else if (startDate) {
      visitorMatch.dateKey = { $gte: String(startDate).trim() };
    } else if (endDate) {
      visitorMatch.dateKey = { $lte: String(endDate).trim() };
    }

    const totalVisitors = await VisitorHit.countDocuments(visitorMatch);
    const todayVisitors = await VisitorHit.countDocuments({
      ...nonAdminPageFilter,
      dateKey: todayDateKey,
    });

    const visitorTrendRaw = await VisitorHit.aggregate([
      {
        $match: {
          ...nonAdminPageFilter,
          dateKey: { $gte: effectiveStartDate, $lte: effectiveEndDate }
        }
      },
      {
        $group: {
          _id: "$dateKey",
          count: { $sum: 1 },
        },
      },
    ]);
    const visitorTrend = mapTrendToDates(visitorTrendRaw, continuousDates);

    // 2. OTP GENERATED (Otp) - DO NOT EXPOSE SENSITIVE VALUES
    const effectiveStartD = new Date(effectiveStartDate + "T00:00:00.000+05:30");
    const effectiveEndD = new Date(effectiveEndDate + "T23:59:59.999+05:30");

    const otpDateFilter = (startDate || endDate)
      ? {
        $or: [
          { updatedAt: { $gte: new Date((startDate || effectiveStartDate) + "T00:00:00.000+05:30"), $lte: new Date((endDate || effectiveEndDate) + "T23:59:59.999+05:30") } },
          { createdAt: { $gte: new Date((startDate || effectiveStartDate) + "T00:00:00.000+05:30"), $lte: new Date((endDate || effectiveEndDate) + "T23:59:59.999+05:30") } },
        ]
      }
      : {};

    const totalOtps = await Otp.countDocuments(otpDateFilter);
    // Align with dashboard: check both updatedAt and createdAt for today's OTP activity
    const todayOtps = await Otp.countDocuments({
      $or: [
        { updatedAt: { $gte: todayStart, $lte: todayEnd } },
        { createdAt: { $gte: todayStart, $lte: todayEnd } }
      ]
    });

    const otpTrendRaw = await Otp.aggregate([
      {
        $match: {
          $or: [
            { updatedAt: { $gte: effectiveStartD, $lte: effectiveEndD } },
            { createdAt: { $gte: effectiveStartD, $lte: effectiveEndD } }
          ],
        },
      },
      {
        $group: {
          _id: { $dateToString: { format: "%Y-%m-%d", timezone: "Asia/Kolkata", date: { $ifNull: ["$updatedAt", "$createdAt"] } } },
          count: { $sum: 1 },
        },
      },
    ]);
    const otpTrend = mapTrendToDates(otpTrendRaw, continuousDates);

    // 3. PURCHASE INTEREST (PreOrderLead)
    const preOrderDateFilter = (startDate || endDate)
      ? { createdAt: { $gte: new Date((startDate || effectiveStartDate) + "T00:00:00.000+05:30"), $lte: new Date((endDate || effectiveEndDate) + "T23:59:59.999+05:30") } }
      : {};

    const totalPreOrders = await PreOrderLead.countDocuments(preOrderDateFilter);
    const todayPreOrders = await PreOrderLead.countDocuments({ createdAt: { $gte: todayStart, $lte: todayEnd } });

    const preOrderTrendRaw = await PreOrderLead.aggregate([
      {
        $match: {
          createdAt: { $gte: effectiveStartD, $lte: effectiveEndD },
        },
      },
      {
        $group: {
          _id: { $dateToString: { format: "%Y-%m-%d", timezone: "Asia/Kolkata", date: "$createdAt" } },
          count: { $sum: 1 },
        },
      },
    ]);
    const preOrderTrend = mapTrendToDates(preOrderTrendRaw, continuousDates);

    // 4. BOOKINGS & TOTAL REVENUE (Confirmed & Paid Bookings)
    // Matches Dashboard Logic: paymentStatus === "paid" OR orderStatus !== "created" & paymentStatus !== "failed"
    const paidBookingBaseFilter = {
      orderStatus: { $ne: "created" },
      paymentStatus: { $nin: ["failed"] },
    };

    const orderDateFilter = (startDate || endDate)
      ? {
        ...paidBookingBaseFilter,
        createdAt: { $gte: new Date((startDate || effectiveStartDate) + "T00:00:00.000+05:30"), $lte: new Date((endDate || effectiveEndDate) + "T23:59:59.999+05:30") },
      }
      : paidBookingBaseFilter;

    const totalCompletedOrders = await Order.countDocuments(orderDateFilter);
    const todayCompletedOrders = await Order.countDocuments({
      ...paidBookingBaseFilter,
      createdAt: { $gte: todayStart, $lte: todayEnd },
    });

    // Calculate all-time total revenue for paid bookings (matches Dashboard: ₹95,420)
    const allTimeRevenueAgg = await Order.aggregate([
      {
        $match: {
          paymentStatus: "paid",
        },
      },
      {
        $group: {
          _id: null,
          totalRevenue: { $sum: { $ifNull: ["$pricing.total", 0] } },
        },
      },
    ]);
    const allTimeRevenue = allTimeRevenueAgg.length > 0 ? (allTimeRevenueAgg[0].totalRevenue || 0) : 0;

    // Calculate total revenue & today's revenue for paid bookings in active date range
    const revenueAgg = await Order.aggregate([
      {
        $match: (startDate || endDate)
          ? {
            paymentStatus: "paid",
            createdAt: { $gte: new Date((startDate || effectiveStartDate) + "T00:00:00.000+05:30"), $lte: new Date((endDate || effectiveEndDate) + "T23:59:59.999+05:30") },
          }
          : { paymentStatus: "paid" },
      },
      {
        $group: {
          _id: null,
          totalRevenue: { $sum: { $ifNull: ["$pricing.total", 0] } },
        },
      },
    ]);
    const totalRevenue = revenueAgg.length > 0 ? (revenueAgg[0].totalRevenue || 0) : 0;

    const todayRevenueAgg = await Order.aggregate([
      {
        $match: {
          paymentStatus: "paid",
          createdAt: { $gte: todayStart, $lte: todayEnd },
        },
      },
      {
        $group: {
          _id: null,
          todayRevenue: { $sum: { $ifNull: ["$pricing.total", 0] } },
        },
      },
    ]);
    const todayRevenue = todayRevenueAgg.length > 0 ? (todayRevenueAgg[0].todayRevenue || 0) : 0;

    const orderTrendRaw = await Order.aggregate([
      {
        $match: {
          ...paidBookingBaseFilter,
          createdAt: { $gte: effectiveStartD, $lte: effectiveEndD },
        },
      },
      {
        $group: {
          _id: { $dateToString: { format: "%Y-%m-%d", timezone: "Asia/Kolkata", date: "$createdAt", timezone: "+05:30" } },
          count: { $sum: 1 },
          revenue: { $sum: { $ifNull: ["$pricing.total", 0] } },
          pujaCount: {
            $sum: {
              $cond: [
                { $regexMatch: { input: { $ifNull: ["$serviceType", "puja"] }, regex: /hom/i } },
                0,
                1,
              ],
            },
          },
          homaCount: {
            $sum: {
              $cond: [
                { $regexMatch: { input: { $ifNull: ["$serviceType", "puja"] }, regex: /hom/i } },
                1,
                0,
              ],
            },
          },
          pujaRevenue: {
            $sum: {
              $cond: [
                { $regexMatch: { input: { $ifNull: ["$serviceType", "puja"] }, regex: /hom/i } },
                0,
                { $ifNull: ["$pricing.total", 0] },
              ],
            },
          },
          homaRevenue: {
            $sum: {
              $cond: [
                { $regexMatch: { input: { $ifNull: ["$serviceType", "puja"] }, regex: /hom/i } },
                { $ifNull: ["$pricing.total", 0] },
                0,
              ],
            },
          },
        },
      },
    ]);
    const completedOrdersTrend = continuousDates.map((dateStr) => {
      const found = orderTrendRaw.find((r) => r._id === dateStr);
      return {
        date: dateStr,
        count: found ? found.count : 0,
        revenue: found ? found.revenue : 0,
        pujaCount: found ? found.pujaCount : 0,
        homaCount: found ? found.homaCount : 0,
        pujaRevenue: found ? found.pujaRevenue : 0,
        homaRevenue: found ? found.homaRevenue : 0,
        sources: {
          Pujas: found ? found.pujaCount : 0,
          Homas: found ? found.homaCount : 0,
        },
      };
    });
    const pujaBookings = orderTrendRaw.reduce((acc, r) => acc + (r.pujaCount || 0), 0);
    const homaBookings = orderTrendRaw.reduce((acc, r) => acc + (r.homaCount || 0), 0);
    const pujaRevenue = orderTrendRaw.reduce((acc, r) => acc + (r.pujaRevenue || 0), 0);
    const homaRevenue = orderTrendRaw.reduce((acc, r) => acc + (r.homaRevenue || 0), 0);

    // 5. DEVOTEE LOGIN ANALYTICS (New Logins vs Repeat Logins)
    // New Login = Devotee whose mobile number was registered newly within the filtered date range (first login)
    // Repeat Login = Existing devotee who returned and logged in again within the filtered date range (loginCount > 1)
    const totalUsersInDb = await User.countDocuments({ role: "user" });

    // New Logins: strictly users newly created within this date range
    const newLoginsCount = await User.countDocuments({
      role: "user",
      createdAt: { $gte: effectiveStartD, $lte: effectiveEndD },
    });

    // Repeat Logins: existing users (created before date range, or loginCount > 1) who logged in within the date range
    const repeatLoginsCount = await User.countDocuments({
      role: "user",
      lastLoginAt: { $gte: effectiveStartD, $lte: effectiveEndD },
      $or: [
        { createdAt: { $lt: effectiveStartD } },
        { loginCount: { $gt: 1 } },
      ],
    });

    // Active devotees who logged in today
    const todayActiveLogins = await User.countDocuments({
      role: "user",
      lastLoginAt: { $gte: todayStart, $lte: todayEnd },
    });

    // Daily Login Trend
    const loginTrendRaw = await User.aggregate([
      {
        $match: {
          lastLoginAt: { $gte: effectiveStartD, $lte: effectiveEndD }
        }
      },
      {
        $group: {
          _id: { $dateToString: { format: "%Y-%m-%d", timezone: "Asia/Kolkata", date: "$lastLoginAt" } },
          count: { $sum: 1 },
          newLoginsCount: {
            $sum: { $cond: [{ $lte: [{ $ifNull: ["$loginCount", 1] }, 1] }, 1, 0] },
          },
          repeatLoginsCount: {
            $sum: { $cond: [{ $gt: [{ $ifNull: ["$loginCount", 1] }, 1] }, 1, 0] },
          },
        }
      }
    ]);
    const loginTrend = continuousDates.map((dateStr) => {
      const found = loginTrendRaw.find((r) => r._id === dateStr);
      return {
        date: dateStr,
        count: found ? found.count : 0,
        newLoginsCount: found ? found.newLoginsCount : 0,
        repeatLoginsCount: found ? found.repeatLoginsCount : 0,
      };
    });

    const formatSourceName = (src) => {
      if (!src || !src.trim() || src.trim().toLowerCase() === "direct") return "Direct";
      const s = src.trim().toLowerCase();
      if (s === "facebook" || s === "fb") return "Facebook";
      if (s === "instagram" || s === "ig") return "Instagram";
      if (s === "google") return "Google";
      if (s === "whatsapp" || s === "wa") return "WhatsApp";
      if (s === "youtube" || s === "yt") return "YouTube";
      return src.trim().charAt(0).toUpperCase() + src.trim().slice(1);
    };

    // Group visitors by UTM Source (Normalized case-insensitively)
    const sourceBreakdownRaw = await VisitorHit.aggregate([
      { $match: visitorMatch },
      {
        $group: {
          _id: { $toLower: { $ifNull: ["$utmSource", "direct"] } },
          count: { $sum: 1 },
        },
      },
      { $sort: { count: -1 } },
      { $limit: 15 },
    ]);

    const sourceBreakdown = sourceBreakdownRaw.map((item) => ({
      source: formatSourceName(item._id),
      count: item.count,
    }));

    // Group visitors by UTM Campaign (Normalized case-insensitively)
    const formatLandingPageTitle = (pathStr) => {
      const clean = String(pathStr || "/").split("?")[0].replace(/\/+$/, "");
      if (!clean || clean === "/") return "Home Page";
      const lastSegment = clean.split("/").filter(Boolean).pop() || clean;
      return lastSegment
        .replace(/[-_]+/g, " ")
        .replace(/\b\w/g, (c) => c.toUpperCase());
    };

    const campaignBreakdownRaw = await VisitorHit.aggregate([
      {
        $match: {
          ...visitorMatch,
        },
      },
      {
        $group: {
          _id: {
            source: { $toLower: { $ifNull: ["$utmSource", "direct"] } },
            campaign: { $ifNull: ["$utmCampaign", ""] },
            landingPage: { $ifNull: ["$landingPage", "/"] },
          },
          count: { $sum: 1 },
        },
      },
      { $sort: { count: -1 } },
      { $limit: 50 },
    ]);

    const campaignBreakdown = campaignBreakdownRaw.map((item) => {
      const hasCampaign = Boolean(item._id.campaign && item._id.campaign.trim());
      return {
        source: formatSourceName(item._id.source),
        campaign: hasCampaign
          ? item._id.campaign
          : formatLandingPageTitle(item._id.landingPage),
        landingPage: item._id.landingPage || "/",
        isUtm: hasCampaign,
        count: item.count,
      };
    });

    return res.status(200).json({
      success: true,
      data: {
        // 5 Core Metric Graphs Data (Ordered 01..05 as requested)
        graphs: {
          websiteViews: {
            title: "Website Views",
            prefix: "01",
            count: totalVisitors,
            todayCount: todayVisitors,
            subtitle: "Total website views",
            trend: visitorTrend,
            color: "blue",
          },
          otpGenerated: {
            title: "OTP Generated",
            prefix: "02",
            count: totalOtps,
            todayCount: todayOtps,
            subtitle: "OTP generation events",
            trend: otpTrend,
            color: "purple",
          },
          loginUsers: {
            title: "Devotee Logins",
            prefix: "03",
            count: (newLoginsCount || 0) + (repeatLoginsCount || 0),
            todayCount: todayActiveLogins || 0,
            newLoginsCount: newLoginsCount || 0,
            repeatLoginsCount: repeatLoginsCount || 0,
            totalUsersCount: totalUsersInDb || 0,
            subtitle: "Registered devotee accounts",
            trend: loginTrend,
            color: "indigo",
          },
          purchaseInterest: {
            title: "Purchase Interest",
            prefix: "04",
            count: totalPreOrders,
            todayCount: todayPreOrders,
            subtitle: "Preorder requests",
            trend: preOrderTrend,
            color: "orange",
          },
          completedOrders: {
            title: "Total Bookings",
            prefix: "05",
            count: totalCompletedOrders || 0,
            todayCount: todayCompletedOrders || 0,
            pujaBookings,
            pujaRevenue,
            homaBookings,
            homaRevenue,
            subtitle: "Confirmed bookings",
            revenue: totalRevenue || 0,
            allTimeRevenue: allTimeRevenue || 0,
            todayRevenue: todayRevenue || 0,
            trend: completedOrdersTrend,
            color: "green",
          },
        },
        // Top-level revenue metrics with safe 0 fallback
        totalRevenue: totalRevenue || 0,
        allTimeRevenue: allTimeRevenue || 0,
        // Preserved fields for existing visitor breakdown
        totalVisitors,
        todayVisitors,
        filteredVisitors: totalVisitors,
        dailyTrend: visitorTrend.map((d) => ({ date: d.date, count: d.count })),
        sourceBreakdown: sourceBreakdown,
        campaignBreakdown: campaignBreakdown,
      },
    });
  } catch (error) {
    console.error("[analytics.controller] Error fetching visitor stats:", error);
    return res.status(500).json({ success: false, message: "Failed to fetch analytics" });
  }
};

