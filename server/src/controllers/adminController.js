import Puja from "../models/pujaModel.js";
import Homa from "../models/homaModel.js";
import Order from "../models/Order.js";
import User from "../models/user.js";
import Otp from "../models/otp.js";
import VisitorHit from "../models/VisitorHit.js";
import jwt from "jsonwebtoken";
import bcrypt from "bcrypt";
import Admin from "../models/Admin.js";
import { escapeRegex } from "../utils/escapeRegex.js";
import {
  sendOrderScheduledWhatsApp,
  sendVideoDeliveredWhatsApp,
} from "../services/whatsapp.service.js";
import { sendOrderConfirmation } from "../services/whatsapp.service.js";
import { sendOrderConfirmationEmail } from "../services/email.service.js";

const resolveServiceScheduleDetails = async (ord) => {
  try {
    if (ord?.serviceId) {
      const isHoma = String(ord.serviceType || "").toUpperCase() === "HOMA";
      const Model = isHoma ? Homa : Puja;
      const doc = await Model.findById(ord.serviceId)
        .select("date time location templeLocation templeVenue")
        .lean();
      if (doc) {
        return {
          pujaDate: doc.date || "",
          pujaTime: doc.time || "",
          location: doc.location || doc.templeLocation || doc.templeVenue || "",
        };
      }
    }
  } catch (err) {
    console.warn("[adminController] Failed to lookup service time/location:", err.message);
  }
  return { pujaDate: "", pujaTime: "", location: "" };
};
export const adminLogin = async (req, res) => {
  try {
    const { email, password } = req.body || {};
    // console.log(`[Express Backend] Admin login attempt for: ${email}`);

    if (!email || !password || typeof email !== "string" || typeof password !== "string") {
      console.warn(`[Express Backend] Admin login failed: Missing email or password`);
      return res.status(400).json({ success: false, message: "Valid email and password are required" });
    }

    const cleanEmail = email.trim().toLowerCase();
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(cleanEmail)) {
      console.warn(`[Express Backend] Admin login failed: Invalid email format for '${cleanEmail}'`);
      return res.status(400).json({ success: false, message: "Invalid email format" });
    }

    const admin = await Admin.findOne({ email: cleanEmail });
    if (!admin) {
      console.warn(`[Express Backend] Admin login failed: No admin account found with email '${cleanEmail}'`);
      return res.status(401).json({ success: false, message: "Invalid email or password" });
    }

    const isMatch = await bcrypt.compare(password, admin.passwordHash);
    if (!isMatch) {
      console.warn(`[Express Backend] Admin login failed: Incorrect password for '${cleanEmail}'`);
      return res.status(401).json({ success: false, message: "Invalid email or password" });
    }

    if (admin.isActive === false) {
      return res.status(403).json({ success: false, message: "This admin account has been deactivated" });
    }

    admin.lastLoginAt = new Date();
    await admin.save();

    const adminRole = admin.adminRole || "super_admin";
    const permissions = Array.isArray(admin.permissions) ? admin.permissions : [];

    const token = jwt.sign(
      { id: admin._id, role: admin.role, adminRole, permissions },
      process.env.JWT_SECRET,
      { expiresIn: "1d" }
    );
    // console.log(`[Express Backend] Admin login successful for '${cleanEmail}', JWT issued.`);

    // Set secure HttpOnly cookie for admin authentication
    const cookieOptions = {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      maxAge: 24 * 60 * 60 * 1000, // 1 day
      path: "/",
      sameSite: process.env.NODE_ENV === "production" ? "none" : "lax",
    };
    res.cookie("adminToken", token, cookieOptions);

    return res.status(200).json({
      success: true,
      message: "Admin logged in successfully",
      token,
      admin: {
        id: admin._id,
        email: admin.email,
        name: admin.name,
        adminRole,
        permissions,
      }
    });
  } catch (error) {
    console.error("[Express Backend] Admin login unexpected error:", error?.stack || error);
    return res.status(500).json({ success: false, message: "Failed to login" });
  }
};

export const adminLogout = async (req, res) => {
  try {
    res.clearCookie("adminToken", {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      path: "/",
      sameSite: process.env.NODE_ENV === "production" ? "none" : "lax",
    });
    return res.status(200).json({ success: true, message: "Logged out successfully" });
  } catch (error) {
    return res.status(500).json({ success: false, message: "Failed to logout" });
  }
};

export const getAdminOrders = async (req, res) => {
  try {
    const {
      page = 1,
      limit = 10,
      service = "All",
      status = "All",
      tab = "active", // "active" | "completed" | "all"
      search = "",
      source = "All",
      paymentStatus,
      startDate,
      endDate,
    } = req.query;

    const limitNum = parseInt(limit, 10) || 10;
    const skip = (Math.max(1, parseInt(page, 10)) - 1) * limitNum;

    const query = {};
    const andConditions = [];

    // Filter unpaid / draft orders: default hides unpaid (pending/failed) and draft "created" orders
    if (paymentStatus && paymentStatus !== "All") {
      query.paymentStatus = paymentStatus;
    } else if (!paymentStatus) {
      query.paymentStatus = { $nin: ["pending", "failed"] };
      query.orderStatus = { $ne: "created" };
    }

    // Tab-based filtering
    if (tab === "completed") {
      andConditions.push({ orderStatus: "completed" });
    } else if (tab === "active") {
      // Exclude completed orders from the active table
      andConditions.push({ orderStatus: { $ne: "completed" } });
    }

    // Status filter (if explicitly passed and not "All")
    if (status && status !== "All") {
      query.orderStatus = new RegExp(`^${escapeRegex(status)}$`, "i");
    }

    // UTM Source filter
    if (source && source !== "All") {
      if (source === "Manual Order") {
        andConditions.push({
          $or: [{ utmSource: "Manual Order" }, { isManual: true }, { source: "manual" }],
        });
      } else if (source === "Direct") {
        andConditions.push({
          $or: [
            { utmSource: "Direct" },
            { utmSource: "" },
            { utmSource: { $exists: false } },
            { utmSource: null },
          ],
        });
      } else {
        andConditions.push({
          utmSource: new RegExp(escapeRegex(source), "i"),
        });
      }
    }

    // Service filter
    if (service && service !== "All") {
      andConditions.push({ $or: [{ itemName: service }, { pooja: service }] });
    }

    // Date range filter (filters on createdAt / booking date)
    if (startDate || endDate) {
      const dateFilter = {};
      if (startDate) {
        const start = new Date(startDate);
        start.setHours(0, 0, 0, 0);
        dateFilter.$gte = start;
      }
      if (endDate) {
        const end = new Date(endDate);
        end.setHours(23, 59, 59, 999);
        dateFilter.$lte = end;
      }
      andConditions.push({
        $or: [
          { createdAt: dateFilter },
          { bookingDate: dateFilter },
        ],
      });
    }

    // Devotee / Order Number search
    if (search && search.trim()) {
      const searchRegex = new RegExp(escapeRegex(search.trim()), "i");
      andConditions.push({
        $or: [
          { customerName: searchRegex },
          { "participants.name": searchRegex },
          { orderNumber: searchRegex },
          { mobileNumber: searchRegex },
          { whatsappNumber: searchRegex },
        ],
      });
    }

    if (andConditions.length > 0) {
      query.$and = andConditions;
    }

    // Base query for counts / stats (paid orders)
    // If a specific service or date range is selected, calculate stats scoped to that filter
    const baseStatsConditions = [{ paymentStatus: { $nin: ["pending", "failed"] } }];
    if (service && service !== "All") {
      baseStatsConditions.push({ $or: [{ itemName: service }, { pooja: service }] });
    }
    if (startDate || endDate) {
      const dateFilter = {};
      if (startDate) {
        const start = new Date(startDate);
        start.setHours(0, 0, 0, 0);
        dateFilter.$gte = start;
      }
      if (endDate) {
        const end = new Date(endDate);
        end.setHours(23, 59, 59, 999);
        dateFilter.$lte = end;
      }
      baseStatsConditions.push({
        $or: [
          { createdAt: dateFilter },
          { bookingDate: dateFilter },
        ],
      });
    }
    const serviceTypeParam = String(req.query.serviceType || "").toLowerCase();
    if (serviceTypeParam === "puja") {
      const pujaRegex = { serviceType: { $regex: /puj|pooj/i } };
      baseStatsConditions.push(pujaRegex);
      query.$and = query.$and || [];
      query.$and.push(pujaRegex);
    } else if (serviceTypeParam === "homa") {
      const homaRegex = { serviceType: { $regex: /hom/i } };
      baseStatsConditions.push(homaRegex);
      query.$and = query.$and || [];
      query.$and.push(homaRegex);
    }

    const baseStatsQuery = baseStatsConditions.length === 1
      ? baseStatsConditions[0]
      : { $and: baseStatsConditions };

    const [
      totalOrders,
      orders,
      activePujas,
      activeHomas,
      statusesRaw,
      totalCount,
      scheduledCount,
      confirmedCount,
      performedCount,
      completedCount,
      cancelledCount,
      refundedCount,
      revenueAgg,
    ] = await Promise.all([
      Order.countDocuments(query),
      Order.find(query)
        .sort(
          String(req.query.sort || req.query.sortBy || "").toLowerCase() === "oldest"
            ? { createdAt: 1 }
            : { createdAt: -1 }
        )
        .skip(skip)
        .limit(limitNum)
        .populate("pooja", "title name imageUrl"),
      Puja.find({ status: "active" }).select("title").lean(),
      Homa.find({ status: "active" }).select("title").lean(),
      Order.distinct("orderStatus"),
      Order.countDocuments(baseStatsQuery),
      Order.countDocuments({ ...baseStatsQuery, orderStatus: "scheduled" }),
      Order.countDocuments({ ...baseStatsQuery, orderStatus: "confirmed" }),
      Order.countDocuments({ ...baseStatsQuery, orderStatus: "performed" }),
      Order.countDocuments({ ...baseStatsQuery, orderStatus: "completed" }),
      Order.countDocuments({ ...baseStatsQuery, orderStatus: "cancelled" }),
      Order.countDocuments({ ...baseStatsQuery, orderStatus: { $in: ["refunded", "refund"] } }),
      Order.aggregate([
        {
          $match: {
            ...baseStatsQuery,
            orderStatus: { $nin: ["cancelled", "refunded", "refund"] },
          },
        },
        {
          $group: {
            _id: null,
            totalRevenue: { $sum: { $ifNull: ["$pricing.total", 0] } },
          },
        },
      ]),
    ]);

    const totalRevenue = Array.isArray(revenueAgg) && revenueAgg.length > 0 ? revenueAgg[0].totalRevenue || 0 : 0;

    const formattedOrders = orders.map((ord) => ({
      ...ord.toObject(),
      serviceName:
        ord.itemName ||
        ord.pooja?.title ||
        ord.pooja?.name ||
        ord.pooja ||
        "Sacred Ritual",
      devoteeName:
        ord.customerName ||
        ord.participants?.[0]?.name ||
        "",
    }));

    return res.status(200).json({
      success: true,
      data: formattedOrders,
      totalOrders,
      totalPages: Math.max(1, Math.ceil(totalOrders / limitNum)),
      currentPage: parseInt(page, 10),
      limit: limitNum,
      services: [
        "All",
        ...new Set(
          (serviceTypeParam === "puja"
            ? activePujas.map((p) => p.title)
            : serviceTypeParam === "homa"
              ? activeHomas.map((h) => h.title)
              : [...activePujas.map((p) => p.title), ...activeHomas.map((h) => h.title)]
          ).filter(Boolean)
        ),
      ],
      statuses: ["All", ...new Set(statusesRaw.filter((s) => Boolean(s) && s !== "created"))],
      sources: ["All", "Google", "Facebook", "Instagram", "WhatsApp", "YouTube", "Direct"],
      sources: ["All", "Google", "Facebook", "Instagram", "WhatsApp", "YouTube", "Direct"],
      stats: {
        total: totalCount,
        scheduled: scheduledCount,
        confirmed: confirmedCount,
        performed: performedCount,
        completed: completedCount,
        cancelled: cancelledCount,
        refunded: refundedCount,
        totalRevenue: Math.round(totalRevenue || 0),
      },
    });
  } catch (error) {
    console.error("Error fetching admin orders:", error);
    return res.status(500).json({ success: false, message: "Failed to fetch orders" });
  }
};

export const createManualOrder = async (req, res) => {
  try {
    const {
      customerName,
      mobileNumber,
      whatsappNumber,
      email,
      serviceType,
      serviceId,
      itemName,
      packageName,
      amount,
      gotra,
      participants,
      prayerWishes,
      scheduledDate,
      paymentStatus,
      paymentMethod,
      transactionId,
      orderStatus,
    } = req.body || {};

    const cleanName = (customerName || "").trim();
    const cleanPhone = (whatsappNumber || mobileNumber || "").trim();

    if (!cleanName || !cleanPhone || !itemName || amount === undefined || amount === null || Number.isNaN(Number(amount))) {
      return res.status(400).json({
        success: false,
        message: "Customer name, phone number, service name, and valid amount are required.",
      });
    }

    // Find or create customer user by phone
    let user = await User.findOne({
      $or: [{ mobileNumber: cleanPhone }, { phone: cleanPhone }, { whatsappNumber: cleanPhone }],
    });

    if (!user) {
      user = await User.create({
        name: cleanName,
        mobileNumber: cleanPhone,
        email: (email || "").trim() || undefined,
        role: "user",
        isVerified: true,
      });
    }

    const numericAmount = Number(amount);
    const normalizedType =
      serviceType && String(serviceType).toLowerCase() === "homa" ? "Homa" : "Pooja";

    const orderData = {
      customer: user._id,
      customerName: cleanName,
      mobileNumber: (mobileNumber || cleanPhone).trim(),
      whatsappNumber: cleanPhone,
      serviceType: normalizedType,
      serviceId: serviceId || undefined,
      itemName: itemName.trim(),
      pooja: itemName.trim(),
      packageName: (packageName || "").trim() || undefined,
      participants:
        Array.isArray(participants) && participants.filter((p) => p && (p.name || "").trim()).length > 0
          ? participants
            .filter((p) => p && (p.name || "").trim())
            .map((p) => ({
              name: p.name.trim(),
              gotra: (p.gotra || "").trim(),
              role: p.role || "participant",
            }))
          : [
            {
              name: cleanName,
              gotra: (gotra || "").trim(),
              role: "devotee",
            },
          ],
      gotra: (gotra || "").trim(),
      wish: (prayerWishes || "").trim(),
      prayerWishes: (prayerWishes || "").trim(),
      amount: numericAmount,
      totalAmount: numericAmount,
      pricing: {
        basePrice: numericAmount,
        total: numericAmount,
      },
      bookingDate: scheduledDate ? new Date(scheduledDate) : new Date(),
      paymentStatus: paymentStatus || "paid",
      paymentMethod: paymentMethod || "manual",
      transactionId: (transactionId || "").trim() || undefined,
      paymentId: (transactionId || "").trim() || undefined,
      orderStatus: orderStatus || "confirmed",
      scheduledDate: scheduledDate ? new Date(scheduledDate) : undefined,
      isManual: true,
      source: "manual",
      utmSource: "Manual Order",
    };

    const createdOrder = await Order.create(orderData);

    // Trigger WhatsApp order confirmation message to user mobile number
    sendOrderConfirmation({
      mobileNumber: cleanPhone,
      orderId: createdOrder.orderNumber || String(createdOrder._id),
    }).catch((err) => {
      console.error("Manual order WhatsApp confirmation failed:", err?.message || err);
    });

    // Trigger admin email notification for manual order
    sendOrderConfirmationEmail(createdOrder).catch((err) => {
      console.error("Manual order admin email notification failed:", err?.message || err);
    });

    return res.status(201).json({
      success: true,
      message: "Manual order created successfully.",
      order: createdOrder,
    });
  } catch (error) {
    console.error("createManualOrder error:", error);
    return res.status(500).json({
      success: false,
      message: error.message || "Failed to create manual order.",
    });
  }
};

export const deleteAdminOrder = async (req, res) => {
  try {
    const { id } = req.params;
    const existing = await Order.findById(id);
    if (!existing) {
      return res.status(404).json({ success: false, message: "Order not found." });
    }
    if (!(existing.isManual || existing.source === "manual" || existing.utmSource === "Manual Order")) {
      return res.status(403).json({ success: false, message: "Only manual orders can be deleted." });
    }
    await Order.findByIdAndDelete(id);
    return res.json({ success: true, message: "Order deleted successfully." });
  } catch (error) {
    console.error("deleteAdminOrder error:", error);
    return res.status(500).json({ success: false, message: error.message || "Failed to delete order." });
  }
};

export const bulkUpdateOrdersStatus = async (req, res) => {
  try {
    const { orderIds, service, orderStatus, scheduledDate, performedDate, videoLink } = req.body;
    if (!orderStatus) {
      return res.status(400).json({ success: false, message: "orderStatus is required" });
    }

    const filter = {};
    if (Array.isArray(orderIds) && orderIds.length > 0) {
      filter._id = { $in: orderIds };
    } else if (service && service !== "All") {
      filter.$or = [{ itemName: service }, { pooja: service }];
    } else {
      return res.status(400).json({ success: false, message: "Please provide orderIds or a specific service" });
    }

    const updateData = { orderStatus };
    if (orderStatus === "refunded" || orderStatus === "refund") {
      updateData.paymentStatus = "refunded";
    }
    if (scheduledDate !== undefined) updateData.scheduledDate = scheduledDate ? new Date(scheduledDate) : null;
    if (performedDate !== undefined) updateData.performedDate = performedDate ? new Date(performedDate) : null;
    if (performedDate !== undefined) updateData.performedDate = performedDate ? new Date(performedDate) : null;
    if (videoLink !== undefined) updateData.videoLink = videoLink;

    const result = await Order.updateMany(filter, { $set: updateData });

    if (orderStatus === "scheduled" || scheduledDate || orderStatus === "completed" || videoLink) {
      const updatedOrders = await Order.find(filter).lean();
      for (const ord of updatedOrders) {
        const recipientMobile = ord.whatsappNumber || ord.mobileNumber;
        if (!recipientMobile) continue;
        const orderNum = ord.orderNumber || ord._id.toString();
        const formattedDate = ord.scheduledDate
          ? new Date(ord.scheduledDate).toLocaleDateString("en-IN", {
            day: "2-digit",
            month: "short",
            year: "numeric",
          })
          : "";
        const formattedTime = ord.scheduledDate
          ? new Date(ord.scheduledDate).toLocaleTimeString("en-IN", {
            hour: "2-digit",
            minute: "2-digit",
            hour12: true,
          })
          : "";
        const participantNames = (ord.participants || [])
          .map((p) => p?.name)
          .filter(Boolean)
          .join(", ");

        if (orderStatus === "scheduled" || scheduledDate) {
          const { pujaDate: serviceDate, pujaTime, location } = await resolveServiceScheduleDetails(ord);
          await sendOrderScheduledWhatsApp({
            mobileNumber: recipientMobile,
            customerName: ord.customerName || "",
            orderId: orderNum,
            serviceType: ord.serviceType || "",
            serviceName: ord.itemName || ord.pooja || "",
            pujaDate: formattedDate || serviceDate,
            pujaTime,
            location,
            rawScheduledDate: ord.scheduledDate || serviceDate,
          });
        } else if (orderStatus === "completed" || videoLink) {
          await sendVideoDeliveredWhatsApp({
            mobileNumber: recipientMobile,
            customerName: ord.customerName || "",
            orderId: orderNum,
            serviceName: ord.itemName || ord.pooja || "",
            pujaDate: formattedDate || new Date().toLocaleDateString("en-IN"),
            sankalpamNames: participantNames || "your",
            videoLink: ord.videoLink || "",
          });
        }
      }
    }

    return res.status(200).json({
      success: true,
      message: `Successfully updated ${result.modifiedCount} order(s) to ${orderStatus}`,
      modifiedCount: result.modifiedCount
    });
  } catch (error) {
    console.error("Error in bulkUpdateOrdersStatus:", error);
    return res.status(500).json({ success: false, message: "Failed to bulk update orders status" });
  }
};

export const updateAdminOrder = async (req, res) => {
  try {
    const { id } = req.params;
    const {
      orderStatus,
      scheduledDate,
      videoLink,
      customerName,
      whatsappNumber,
      mobileNumber,
      gotra,
      wish,
      paymentMethod,
      paymentStatus,
      transactionId,
      packageName,
      amount,
    } = req.body;

    const updateData = {};
    if (orderStatus !== undefined) {
      updateData.orderStatus = orderStatus;
      if (orderStatus === "refunded" || orderStatus === "refund") {
        updateData.paymentStatus = "refunded";
      }
    }
    if (scheduledDate !== undefined) updateData.scheduledDate = scheduledDate ? new Date(scheduledDate) : null;
    if (videoLink !== undefined) updateData.videoLink = videoLink;
    if (customerName !== undefined) updateData.customerName = String(customerName).trim();
    if (whatsappNumber !== undefined) updateData.whatsappNumber = String(whatsappNumber).trim();
    if (mobileNumber !== undefined) updateData.mobileNumber = String(mobileNumber).trim();
    if (gotra !== undefined) updateData.gotra = String(gotra).trim();
    if (wish !== undefined) {
      updateData.wish = String(wish).trim();
      updateData.prayerWishes = String(wish).trim();
    }
    if (paymentMethod !== undefined) updateData.paymentMethod = paymentMethod;
    if (paymentStatus !== undefined) updateData.paymentStatus = paymentStatus;
    if (transactionId !== undefined) {
      updateData.transactionId = String(transactionId).trim();
      updateData.paymentId = String(transactionId).trim();
    }
    if (packageName !== undefined) updateData.packageName = String(packageName).trim();
    if (amount !== undefined && amount !== "" && !Number.isNaN(Number(amount))) {
      const numAmt = Number(amount);
      updateData.amount = numAmt;
      updateData.totalAmount = numAmt;
      updateData["pricing.total"] = numAmt;
    }

    const updatedOrder = await Order.findByIdAndUpdate(
      id,
      { $set: updateData },
      { returnDocument: 'after' }
    );

    if (!updatedOrder) {
      return res.status(404).json({ success: false, message: "Order not found" });
    }

    const recipientMobile = updatedOrder.whatsappNumber || updatedOrder.mobileNumber;
    const orderNum = updatedOrder.orderNumber || updatedOrder._id.toString();
    const formattedDate = updatedOrder.scheduledDate
      ? new Date(updatedOrder.scheduledDate).toLocaleDateString("en-IN", {
        day: "2-digit",
        month: "short",
        year: "numeric",
      })
      : "";
    const formattedTime = updatedOrder.scheduledDate
      ? new Date(updatedOrder.scheduledDate).toLocaleTimeString("en-IN", {
        hour: "2-digit",
        minute: "2-digit",
        hour12: true,
      })
      : "";
    const participantNames = (updatedOrder.participants || [])
      .map((p) => p?.name)
      .filter(Boolean)
      .join(", ");

    if ((orderStatus === "scheduled" || scheduledDate) && recipientMobile) {
      const { pujaDate: serviceDate, pujaTime, location } = await resolveServiceScheduleDetails(updatedOrder);
      await sendOrderScheduledWhatsApp({
        mobileNumber: recipientMobile,
        customerName: updatedOrder.customerName || "",
        orderId: orderNum,
        serviceType: updatedOrder.serviceType || "",
        serviceName: updatedOrder.itemName || updatedOrder.pooja || "",
        pujaDate: formattedDate || serviceDate,
        pujaTime,
        location,
        rawScheduledDate: updatedOrder.scheduledDate || serviceDate,
      });
    } else if ((orderStatus === "completed" || videoLink) && recipientMobile) {
      await sendVideoDeliveredWhatsApp({
        mobileNumber: recipientMobile,
        customerName: updatedOrder.customerName || "",
        orderId: orderNum,
        serviceName: updatedOrder.itemName || updatedOrder.pooja || "",
        pujaDate: formattedDate || new Date().toLocaleDateString("en-IN"),
        sankalpamNames: participantNames || "your",
        videoLink: updatedOrder.videoLink || "",
      });
    }

    return res.status(200).json({ success: true, message: "Order updated successfully", data: updatedOrder });
  } catch (error) {
    console.error("Error updating admin order:", error);
    return res.status(500).json({ success: false, message: "Failed to update order" });
  }
};

export const getAdminOrderById = async (req, res) => {
  try {
    const { id } = req.params;
    let order;

    if (id.startsWith("PS-")) {
      order = await Order.findOne({ orderNumber: id }).populate("customer", "name email mobileNumber whatsappNumber addresses");
    } else {
      order = await Order.findById(id).populate("customer", "name email mobileNumber whatsappNumber addresses");
    }

    if (!order) {
      return res.status(404).json({ success: false, message: "Order not found" });
    }

    const serviceName = order.itemName || order.pooja?.title || order.pooja?.name || order.pooja || "Sacred Ritual";
    const devoteeName = order.customerName || order.participants?.[0]?.name || "";

    return res.status(200).json({
      success: true,
      data: {
        ...order.toObject(),
        serviceName,
        devoteeName
      }
    });
  } catch (error) {
    console.error("Error fetching admin order details:", error);
    return res.status(500).json({ success: false, message: "Failed to fetch order details" });
  }
};

export const getAdminStats = async (req, res) => {
  try {
    const pujaCount = await Puja.countDocuments({ status: "active" });
    const homaCount = await Homa.countDocuments({ status: "active" });
    const confirmedOrderFilter = {
      orderStatus: { $ne: "created" },
      paymentStatus: { $nin: ["failed"] },
    };
    const ordersCount = await Order.countDocuments(confirmedOrderFilter);

    // OTP Statistics: Query ONLY from the 'otps' collection directly (using IST 12:00 AM)
    const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000;
    const nowIST = new Date(Date.now() + IST_OFFSET_MS);
    const startOfToday = new Date(
      Date.UTC(nowIST.getUTCFullYear(), nowIST.getUTCMonth(), nowIST.getUTCDate(), 0, 0, 0, 0) - IST_OFFSET_MS
    );

    const totalOtps = await Otp.countDocuments({});
    const todayOtps = await Otp.countDocuments({
      $or: [
        { updatedAt: { $gte: startOfToday } },
        { createdAt: { $gte: startOfToday } },
      ],
    });
    const verifiedOtps = await Otp.countDocuments({ verified: true });
    const pendingOtps = await Otp.countDocuments({ verified: false, expiresAt: { $gt: new Date() } });

    const revenueResult = await Order.aggregate([
      { $match: { paymentStatus: "paid" } },
      { $group: { _id: null, total: { $sum: "$pricing.total" } } }
    ]);
    const revenue = revenueResult[0]?.total || 0;

    const todayDateKey = new Date().toISOString().slice(0, 10);
    // Exclude internal admin portal visits so only real devotee visitors are counted
    const nonAdminPageFilter = {
      $or: [
        { landingPage: { $exists: false } },
        { landingPage: null },
        { landingPage: { $not: /^\/?admin/i } }
      ]
    };
    const totalVisitors = await VisitorHit.countDocuments(nonAdminPageFilter);
    const todayVisitors = await VisitorHit.countDocuments({ ...nonAdminPageFilter, dateKey: todayDateKey });

    // Group visitors by UTM Source
    const visitorSourceStats = await VisitorHit.aggregate([
      { $match: nonAdminPageFilter },
      {
        $group: {
          _id: { $ifNull: ["$utmSource", "Direct"] },
          count: { $sum: 1 },
        },
      },
      { $sort: { count: -1 } },
      { $limit: 10 },
    ]);

    // Group visitors by UTM Campaign
    const visitorCampaignStats = await VisitorHit.aggregate([
      {
        $match: {
          ...nonAdminPageFilter,
          utmCampaign: { $exists: true, $ne: "" },
        },
      },
      {
        $group: {
          _id: {
            source: "$utmSource",
            campaign: "$utmCampaign",
          },
          count: { $sum: 1 },
        },
      },
      { $sort: { count: -1 } },
      { $limit: 15 },
    ]);

    const serviceBreakdown = await Order.aggregate([
      {
        $match: {
          orderStatus: { $in: ["confirmed", "scheduled", "performed", "completed", "CONFIRMED", "SCHEDULED", "PERFORMED", "COMPLETED"] },
        },
      },
      {
        $group: {
          _id: { $toLower: { $ifNull: ["$serviceType", "puja"] } },
          count: { $sum: 1 },
          revenue: { $sum: { $ifNull: ["$pricing.total", 0] } },
        },
      },
    ]);

    let pujaBookings = 0;
    let pujaRevenue = 0;
    let homaBookings = 0;
    let homaRevenue = 0;
    for (const row of serviceBreakdown) {
      const key = String(row._id || "");
      if (key.includes("hom")) {
        homaBookings += row.count || 0;
        homaRevenue += row.revenue || 0;
      } else {
        pujaBookings += row.count || 0;
        pujaRevenue += row.revenue || 0;
      }
    }

    return res.status(200).json({
      success: true,
      data: {
        pujas: pujaCount,
        homas: homaCount,
        orders: ordersCount,
        revenue,
        pujaBookings,
        pujaRevenue,
        homaBookings,
        homaRevenue,
        visitors: {
          total: totalVisitors,
          today: todayVisitors,
          sources: visitorSourceStats.map((item) => ({
            source: item._id || "Direct",
            count: item.count,
          })),
          campaigns: visitorCampaignStats.map((item) => ({
            source: item._id.source || "Direct",
            campaign: item._id.campaign,
            count: item.count,
          })),
        },
        otps: {
          total: totalOtps,
          today: todayOtps,
          verified: verifiedOtps,
          pending: pendingOtps
        },
      },
    });
  } catch (error) {
    console.error("Error fetching admin stats:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to fetch admin stats",
    });
  }
};

export const getAdminPayments = async (req, res) => {
  try {
    const orders = await Order.find({}).sort({ createdAt: -1 }).populate("customer");

    let totalRevenue = 0;
    let monthlyRevenue = 0;
    let successfulPayments = 0;
    let pendingPayments = 0;

    const currentMonth = new Date().getMonth();
    const currentYear = new Date().getFullYear();

    orders.forEach((ord) => {
      if (ord.paymentStatus === "paid") {
        totalRevenue += (ord.pricing?.total || 0);
        successfulPayments++;

        const orderDate = new Date(ord.createdAt);
        if (orderDate.getMonth() === currentMonth && orderDate.getFullYear() === currentYear) {
          monthlyRevenue += (ord.pricing?.total || 0);
        }
      } else if (ord.paymentStatus === "pending") {
        pendingPayments++;
      }
    });

    const recentTransactions = orders.slice(0, 10).map((ord) => ({
      transactionId: ord.paymentDetails?.transactionId || `TXN-${ord.orderNumber}`,
      devoteeName: ord.customerName || (ord.participants && ord.participants.length > 0 ? ord.participants[0].name : ""),
      method: ord.paymentDetails?.paymentMethod || "Online Payment",
      amount: ord.pricing?.total || 0,
      status: ord.paymentStatus || "pending",
      currency: ord.pricing?.currency || "INR"
    }));

    return res.status(200).json({
      success: true,
      data: {
        totalRevenue,
        monthlyRevenue,
        successfulPayments,
        pendingPayments,
        recentTransactions
      }
    });
  } catch (error) {
    console.error("Error fetching admin payments:", error);
    return res.status(500).json({ success: false, message: "Failed to fetch payments" });
  }
};

export const bulkScheduleOrders = async (req, res) => {
  try {
    const { service, scheduledDate } = req.body;
    if (!service || service === "All" || !scheduledDate) {
      return res.status(400).json({ success: false, message: "Valid service name and scheduledDate are required." });
    }

    const selectedDate = new Date(scheduledDate);
    const newStatus = "scheduled";
    const query = { $or: [{ itemName: service }, { pooja: service }] };

    const result = await Order.updateMany(query, {
      $set: {
        orderStatus: newStatus,
        scheduledDate: selectedDate.toISOString()
      }
    });

    return res.status(200).json({ success: true, message: `Successfully updated ${result.modifiedCount} orders.`, count: result.modifiedCount });
  } catch (error) {
    console.error("Error bulk updating orders:", error);
    return res.status(500).json({ success: false, message: "Failed to bulk update orders" });
  }
};

export const getAdminUsers = async (req, res) => {
  try {
    const { search, status, sort, fromDate, toDate, trash, page = 1, limit = 10 } = req.query;

    const isTrash = trash === "true" || trash === true;
    const query = {
      role: "user",
      isDeleted: isTrash ? true : { $ne: true }
    };

    if (search && search.trim()) {
      const escaped = escapeRegex(search.trim());
      const regex = new RegExp(escaped, "i");
      query.$or = [{ name: regex }, { email: regex }, { mobileNumber: regex }, { whatsappNumber: regex }];
    }

    if (status && status !== "All") {
      const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
      if (status.toLowerCase() === "active") {
        query.lastLoginAt = { $gte: sevenDaysAgo };
      } else if (status.toLowerCase() === "inactive") {
        query.$and = query.$and || [];
        query.$and.push({
          $or: [
            { lastLoginAt: { $lt: sevenDaysAgo } },
            { lastLoginAt: { $exists: false } },
            { lastLoginAt: null },
          ],
        });
      }
    }

    // Date range filter on user registration (createdAt) or deletedAt for trash
    if (fromDate || toDate) {
      const dateField = isTrash ? "deletedAt" : "createdAt";
      query[dateField] = {};
      if (fromDate) {
        const start = new Date(fromDate);
        start.setHours(0, 0, 0, 0);
        query[dateField].$gte = start;
      }
      if (toDate) {
        const end = new Date(toDate);
        end.setHours(23, 59, 59, 999);
        query[dateField].$lte = end;
      }
    }

    // Get all completed/confirmed orders aggregated by customer ID to calculate total amount spent
    const spendAgg = await Order.aggregate([
      {
        $match: {
          $or: [
            { paymentStatus: "paid" },
            { paymentStatus: "captured" },
            { paymentStatus: "successful" },
            { orderStatus: { $in: ["confirmed", "scheduled", "performed", "completed"] } }
          ]
        }
      },
      {
        $group: {
          _id: "$customer",
          totalSpent: { $sum: { $ifNull: ["$pricing.total", 0] } },
          ordersCount: { $sum: 1 }
        }
      }
    ]);

    const spendMap = new Map();
    spendAgg.forEach((item) => {
      if (item._id) {
        spendMap.set(String(item._id), item.totalSpent);
      }
    });

    const now = new Date();
    const totalUsersCount = await User.countDocuments({ role: "user", isDeleted: { $ne: true } });
    const verifiedUsersCount = await User.countDocuments({ role: "user", isDeleted: { $ne: true }, isVerified: true });

    // Count currently logged-in users with valid 7-day session window
    const currentlyLoggedInCount = await User.countDocuments({
      role: "user",
      isDeleted: { $ne: true },
      isLoggedIn: true,
      $or: [
        { sessionExpiresAt: { $gt: now } },
        { lastLoginAt: { $gte: new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000) } }
      ]
    });

    const trashUsersCount = await User.countDocuments({ role: "user", isDeleted: true });

    let totalRevenueAllUsers = 0;
    spendAgg.forEach((item) => {
      totalRevenueAllUsers += item.totalSpent || 0;
    });

    let sortOption = { lastLoginAt: -1, createdAt: -1 };
    if (sort === "oldest") sortOption = { createdAt: 1 };
    else if (sort === "name_asc") sortOption = { name: 1 };
    else if (sort === "name_desc") sortOption = { name: -1 };

    const totalFiltered = await User.countDocuments(query);
    const pageNum = Math.max(1, parseInt(page, 10) || 1);
    const limitNum = Math.max(1, Math.min(100, parseInt(limit, 10) || 10));
    const skip = (pageNum - 1) * limitNum;

    const users = await User.find(query)
      .sort(sortOption)
      .skip(skip)
      .limit(limitNum)
      .select("-password")
      .lean();

    // Fetch earliest Order UTM attribution for each user if not directly on User
    const userIds = users.map((u) => u._id);
    const orderSources = await Order.find({ customer: { $in: userIds } })
      .sort({ createdAt: 1 })
      .select("customer utmSource utmCampaign referrer landingPage")
      .lean();

    const userSourceMap = new Map();
    orderSources.forEach((ord) => {
      if (ord.customer && !userSourceMap.has(String(ord.customer))) {
        userSourceMap.set(String(ord.customer), {
          utmSource: ord.utmSource || "Direct",
          utmCampaign: ord.utmCampaign || "",
          referrer: ord.referrer || "",
          landingPage: ord.landingPage || "",
        });
      }
    });

    const formattedUsers = users.map((u) => {
      const uId = String(u._id);
      const totalSpent = spendMap.get(uId) || 0;
      const fallbackSource = userSourceMap.get(uId);
      const resolvedSource = u.utmSource && u.utmSource !== "Direct"
        ? u.utmSource
        : (fallbackSource?.utmSource || u.utmSource || "Direct");
      const resolvedCampaign = u.utmCampaign || fallbackSource?.utmCampaign || "";
      const resolvedReferrer = u.referrer || fallbackSource?.referrer || "";
      const resolvedLandingPage = u.landingPage || fallbackSource?.landingPage || "";

      const isSessionActive = Boolean(
        u.isLoggedIn &&
        u.sessionExpiresAt &&
        new Date(u.sessionExpiresAt) > now
      );

      return {
        _id: u._id,
        name: u.name || "",
        email: u.email || "N/A",
        mobileNumber: u.mobileNumber || "N/A",
        whatsappNumber: u.whatsappNumber || "",
        utmSource: resolvedSource && resolvedSource !== "Direct" ? resolvedSource : (resolvedSource === "Direct" ? "Direct" : "-"),
        utmCampaign: resolvedCampaign,
        referrer: resolvedReferrer || "-",
        landingPage: resolvedLandingPage || "-",
        firstVisitedAt: u.firstVisitedAt || u.createdAt,
        totalAmountSpent: totalSpent,
        isVerified: u.isVerified !== false,
        status: u.isVerified !== false ? "Active" : "Inactive",
        isLoggedIn: isSessionActive,
        sessionStatus: isSessionActive ? "Active" : "Offline",
        lastLoginAt: u.lastLoginAt || null,
        sessionExpiresAt: u.sessionExpiresAt || null,
        createdAt: u.createdAt,
        deletedAt: u.deletedAt || null,
        isDeleted: Boolean(u.isDeleted),
        addresses: u.addresses || []
      };
    });

    return res.status(200).json({
      success: true,
      data: {
        users: formattedUsers,
        pagination: {
          total: totalFiltered,
          page: pageNum,
          limit: limitNum,
          totalPages: Math.ceil(totalFiltered / limitNum) || 1
        },
        stats: {
          totalUsers: totalUsersCount,
          verifiedUsers: verifiedUsersCount,
          activeUsers: verifiedUsersCount,
          currentlyLoggedIn: currentlyLoggedInCount,
          trashUsers: trashUsersCount,
          totalRevenue: totalRevenueAllUsers
        }
      }
    });
  } catch (error) {
    console.error("Error fetching admin users:", error);
    return res.status(500).json({ success: false, message: "Failed to fetch users" });
  }
};

export const createAdminUser = async (req, res) => {
  try {
    const {
      name,
      email,
      mobileNumber,
      whatsappNumber,
      isVerified,
      utmSource,
      referrer,
      landingPage,
    } = req.body;

    if (!name?.trim() || !mobileNumber?.trim()) {
      return res.status(400).json({
        success: false,
        message: "Name and mobile number are required",
      });
    }

    const normalizedMobile = mobileNumber.trim();
    const existing = await User.findOne({ mobileNumber: normalizedMobile });
    if (existing) {
      return res.status(409).json({
        success: false,
        message: "A user with this mobile number already exists",
      });
    }

    const user = await User.create({
      name: name.trim(),
      email: email ? email.trim().toLowerCase() : "",
      mobileNumber: normalizedMobile,
      whatsappNumber: whatsappNumber ? whatsappNumber.trim() : normalizedMobile,
      isVerified: isVerified !== undefined ? Boolean(isVerified) : true,
      utmSource: utmSource ? utmSource.trim() : "Admin Manual",
      referrer: referrer ? referrer.trim() : "",
      landingPage: landingPage ? landingPage.trim() : "",
    });

    return res.status(201).json({ success: true, data: user });
  } catch (error) {
    console.error("Error creating admin user:", error);
    return res.status(500).json({ success: false, message: "Failed to create user" });
  }
};

export const updateAdminUser = async (req, res) => {
  try {
    const { id } = req.params;
    const { name, email, mobileNumber, whatsappNumber, isVerified, addresses, utmSource, referrer, landingPage } = req.body;

    const user = await User.findById(id);
    if (!user) {
      return res.status(404).json({ success: false, message: "User not found" });
    }

    if (name !== undefined) user.name = name.trim();
    if (email !== undefined) user.email = email.trim().toLowerCase();
    if (mobileNumber !== undefined) user.mobileNumber = mobileNumber.trim();
    if (whatsappNumber !== undefined) user.whatsappNumber = whatsappNumber.trim();
    if (isVerified !== undefined) user.isVerified = Boolean(isVerified);
    if (utmSource !== undefined) user.utmSource = String(utmSource).trim();
    if (referrer !== undefined) user.referrer = String(referrer).trim();
    if (landingPage !== undefined) user.landingPage = String(landingPage).trim();
    if (Array.isArray(addresses)) {
      user.addresses = addresses;
    }

    await user.save();

    return res.status(200).json({
      success: true,
      message: "User updated successfully",
      data: user
    });
  } catch (error) {
    console.error("Error updating user:", error);
    return res.status(500).json({ success: false, message: "Failed to update user" });
  }
};

// Soft delete a single user -> moves to trash
export const deleteAdminUser = async (req, res) => {
  try {
    const { id } = req.params;
    const user = await User.findById(id);
    if (!user) {
      return res.status(404).json({ success: false, message: "User not found" });
    }

    if (user.role === "admin") {
      return res.status(403).json({ success: false, message: "Admin users cannot be deleted" });
    }

    user.isDeleted = true;
    user.deletedAt = new Date();
    await user.save();

    return res.status(200).json({
      success: true,
      message: "User moved to trash successfully"
    });
  } catch (error) {
    console.error("Error soft deleting user:", error);
    return res.status(500).json({ success: false, message: "Failed to delete user" });
  }
};

// Bulk soft delete users -> moves to trash
export const bulkSoftDeleteUsers = async (req, res) => {
  try {
    const { userIds } = req.body;
    if (!Array.isArray(userIds) || userIds.length === 0) {
      return res.status(400).json({ success: false, message: "Please provide an array of userIds" });
    }

    const result = await User.updateMany(
      { _id: { $in: userIds }, role: { $ne: "admin" } },
      { $set: { isDeleted: true, deletedAt: new Date() } }
    );

    return res.status(200).json({
      success: true,
      message: `${result.modifiedCount} user(s) moved to trash`,
      modifiedCount: result.modifiedCount
    });
  } catch (error) {
    console.error("Error in bulkSoftDeleteUsers:", error);
    return res.status(500).json({ success: false, message: "Failed to move users to trash" });
  }
};

// Restore a single user from trash
export const restoreAdminUser = async (req, res) => {
  try {
    const { id } = req.params;
    const user = await User.findById(id);
    if (!user) {
      return res.status(404).json({ success: false, message: "User not found" });
    }

    user.isDeleted = false;
    user.deletedAt = null;
    await user.save();

    return res.status(200).json({
      success: true,
      message: "User restored successfully",
      data: user
    });
  } catch (error) {
    console.error("Error restoring user:", error);
    return res.status(500).json({ success: false, message: "Failed to restore user" });
  }
};

// Bulk restore users from trash
export const bulkRestoreUsers = async (req, res) => {
  try {
    const { userIds } = req.body;
    if (!Array.isArray(userIds) || userIds.length === 0) {
      return res.status(400).json({ success: false, message: "Please provide an array of userIds" });
    }

    const result = await User.updateMany(
      { _id: { $in: userIds } },
      { $set: { isDeleted: false, deletedAt: null } }
    );

    return res.status(200).json({
      success: true,
      message: `${result.modifiedCount} user(s) restored successfully`,
      modifiedCount: result.modifiedCount
    });
  } catch (error) {
    console.error("Error in bulkRestoreUsers:", error);
    return res.status(500).json({ success: false, message: "Failed to restore users" });
  }
};

// Permanently delete a single user
export const permanentDeleteAdminUser = async (req, res) => {
  try {
    const { id } = req.params;
    const user = await User.findById(id);
    if (!user) {
      return res.status(404).json({ success: false, message: "User not found" });
    }

    if (user.role === "admin") {
      return res.status(403).json({ success: false, message: "Admin users cannot be permanently deleted" });
    }

    await User.findByIdAndDelete(id);

    return res.status(200).json({
      success: true,
      message: "User permanently deleted from database"
    });
  } catch (error) {
    console.error("Error permanently deleting user:", error);
    return res.status(500).json({ success: false, message: "Failed to permanently delete user" });
  }
};

// Bulk permanent delete users from trash
export const bulkPermanentDeleteUsers = async (req, res) => {
  try {
    const { userIds } = req.body;
    if (!Array.isArray(userIds) || userIds.length === 0) {
      return res.status(400).json({ success: false, message: "Please provide an array of userIds" });
    }

    const result = await User.deleteMany({
      _id: { $in: userIds },
      role: { $ne: "admin" }
    });

    return res.status(200).json({
      success: true,
      message: `${result.deletedCount} user(s) permanently deleted`,
      deletedCount: result.deletedCount
    });
  } catch (error) {
    console.error("Error in bulkPermanentDeleteUsers:", error);
    return res.status(500).json({ success: false, message: "Failed to permanently delete users" });
  }
};

// Fetch comprehensive user profile details and recent orders for Admin drawer
export const getAdminUserById = async (req, res) => {
  try {
    const { id } = req.params;
    const user = await User.findById(id).select("-password").lean();
    if (!user) {
      return res.status(404).json({ success: false, message: "User not found" });
    }

    const orders = await Order.find({
      customer: user._id,
      paymentStatus: "paid",
    })
      .sort({ createdAt: -1 })
      .select("orderNumber itemName pooja serviceType pricing orderStatus paymentStatus createdAt bookingDate")
      .lean();

    const totalSpent = orders.reduce((sum, ord) => {
      if (!["cancelled", "refunded"].includes(ord.orderStatus)) {
        return sum + (ord.pricing?.total || 0);
      }
      return sum;
    }, 0);

    const now = new Date();
    const isSessionActive = Boolean(
      user.isLoggedIn &&
      user.sessionExpiresAt &&
      new Date(user.sessionExpiresAt) > now
    );

    return res.status(200).json({
      success: true,
      data: {
        ...user,
        isLoggedIn: isSessionActive,
        sessionStatus: isSessionActive ? "Active" : "Offline",
        totalAmountSpent: totalSpent,
        totalOrdersCount: orders.length,
        orders: orders.map((o) => ({
          _id: o._id,
          orderNumber: o.orderNumber,
          serviceName: o.itemName || o.pooja || "Sacred Ritual",
          serviceType: o.serviceType || "Puja",
          amount: o.pricing?.total || 0,
          orderStatus: o.orderStatus,
          paymentStatus: o.paymentStatus,
          createdAt: o.createdAt,
          bookingDate: o.bookingDate,
        })),
      },
    });
  } catch (error) {
    console.error("Error in getAdminUserById:", error);
    return res.status(500).json({ success: false, message: "Failed to fetch user details" });
  }
};

// ── Multi-Admin RBAC Management (Super Admin only) ──

export const listAdmins = async (req, res) => {
  try {
    const admins = await Admin.find({})
      .select("-passwordHash")
      .sort({ createdAt: -1 })
      .lean();
    return res.status(200).json({ success: true, data: admins });
  } catch (error) {
    console.error("Error in listAdmins:", error);
    return res.status(500).json({ success: false, message: "Failed to fetch admins" });
  }
};

export const createAdminAccount = async (req, res) => {
  try {
    const { name, email, password, adminRole = "admin", permissions = [], isActive = true } = req.body || {};
    if (!name || !email || !password) {
      return res.status(400).json({ success: false, message: "Name, email, and password are required" });
    }
    if (String(password).length < 6) {
      return res.status(400).json({ success: false, message: "Password must be at least 6 characters" });
    }
    const cleanEmail = String(email).trim().toLowerCase();
    const existing = await Admin.findOne({ email: cleanEmail });
    if (existing) {
      return res.status(409).json({ success: false, message: "An admin with this email already exists" });
    }
    const passwordHash = await bcrypt.hash(String(password), 10);
    const created = await Admin.create({
      name: String(name).trim(),
      email: cleanEmail,
      passwordHash,
      role: "admin",
      adminRole: adminRole === "super_admin" ? "super_admin" : "admin",
      permissions: Array.isArray(permissions) ? permissions.map(String) : [],
      isActive: Boolean(isActive),
    });
    return res.status(201).json({
      success: true,
      message: "Admin created successfully",
      data: {
        _id: created._id,
        name: created.name,
        email: created.email,
        adminRole: created.adminRole,
        permissions: created.permissions,
        isActive: created.isActive,
        createdAt: created.createdAt,
      },
    });
  } catch (error) {
    console.error("Error in createAdminUser:", error);
    return res.status(500).json({ success: false, message: "Failed to create admin" });
  }
};

export const updateAdminAccount = async (req, res) => {
  try {
    const { id } = req.params;
    const { name, password, adminRole, permissions, isActive } = req.body || {};
    const admin = await Admin.findById(id);
    if (!admin) {
      return res.status(404).json({ success: false, message: "Admin not found" });
    }
    if (name !== undefined) admin.name = String(name).trim();
    if (adminRole !== undefined) {
      admin.adminRole = adminRole === "super_admin" ? "super_admin" : "admin";
    }
    if (Array.isArray(permissions)) {
      admin.permissions = permissions.map(String);
    }
    if (typeof isActive === "boolean") {
      if (!isActive && String(admin._id) === String(req.user?.id)) {
        return res.status(400).json({ success: false, message: "You cannot deactivate your own account" });
      }
      admin.isActive = isActive;
    }
    if (password && String(password).trim().length > 0) {
      if (String(password).length < 6) {
        return res.status(400).json({ success: false, message: "Password must be at least 6 characters" });
      }
      admin.passwordHash = await bcrypt.hash(String(password), 10);
    }
    await admin.save();
    return res.status(200).json({
      success: true,
      message: "Admin updated successfully",
      data: {
        _id: admin._id,
        name: admin.name,
        email: admin.email,
        adminRole: admin.adminRole,
        permissions: admin.permissions,
        isActive: admin.isActive,
        lastLoginAt: admin.lastLoginAt,
      },
    });
  } catch (error) {
    console.error("Error in updateAdminUser:", error);
    return res.status(500).json({ success: false, message: "Failed to update admin" });
  }
};

export const deleteAdminAccount = async (req, res) => {
  try {
    const { id } = req.params;
    if (String(id) === String(req.user?.id)) {
      return res.status(400).json({ success: false, message: "You cannot delete your own account" });
    }
    const deleted = await Admin.findByIdAndDelete(id);
    if (!deleted) {
      return res.status(404).json({ success: false, message: "Admin not found" });
    }
    return res.status(200).json({ success: true, message: "Admin deleted successfully" });
  } catch (error) {
    console.error("Error in deleteAdminUser:", error);
    return res.status(500).json({ success: false, message: "Failed to delete admin" });
  }
};