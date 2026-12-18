import PreOrderLead from "../models/PreOrderLead.js";
import crypto from "crypto";
import Order from "../models/Order.js";
import User from "../models/user.js";
import {
    createRazorpayOrder,
    verifyRazorpayPayment,
    fetchRazorpayPayment,
} from "../services/payment.service.js";
import { markOrderPaid } from "../services/orderPayment.service.js";
import { computeServerPrice } from "../services/pricing.service.js";
import { sendOrderToNotifyPulse } from "../services/notifyPulse.service.js";

export const createPaymentOrder = async (req, res) => {
    try {
        const { orderDetails } = req.body;

        if (!orderDetails || typeof orderDetails !== "object") {
            return res.status(400).json({
                success: false,
                message: "orderDetails are required to create a payment order",
            });
        }

        const customUniqueId = `${crypto.randomBytes(8).toString("hex").toUpperCase()}`;
        const orderReceipt = `rcpt_${customUniqueId}`;

        const {
            pooja,
            serviceId,
            serviceType,
            customer,
            customerName,
            itemName,
            mobileNumber,
            whatsappNumber,
            participants,
            gotra,
            doesNotKnowGotra,
            wish,
            promoCode, // Discount coupon code (e.g. DISCOUNT50)
            promo, // Tracking query parameter (e.g. ?promo=navratri_campaign)
            packageId,
            offerings,
            utmSource,
            utmMedium,
            utmCampaign,
            utmTerm,
            utmContent,
            referrer,
            landingPage,
            isTarpanam,
        } = orderDetails;

        if (!whatsappNumber || !String(whatsappNumber).trim()) {
            return res.status(400).json({
                success: false,
                message: "WhatsApp number is required",
            });
        }

        const authenticatedUserId = req.user?.role === "admin" && customer
            ? customer
            : (req.user?.id || customer);

        if (!authenticatedUserId) {
            return res.status(400).json({
                success: false,
                message: "Customer ID is required",
            });
        }

        const cleanParticipants = (participants || [])
            .map((p) => {
                if (typeof p === "string") {
                    return {
                        name: p.trim(),
                        gotra: doesNotKnowGotra ? "" : (gotra || "").trim(),
                        doesNotKnowGotra: Boolean(doesNotKnowGotra),
                    };
                }
                const name = (p?.name || "").trim();
                const pDoesNotKnow = Boolean(p?.doesNotKnowGotra || p?.dontKnowGotra || p?.doNotKnowGotra);
                const pGotra = pDoesNotKnow ? "" : (p?.gotra || "").trim();
                return {
                    name,
                    gotra: pGotra,
                    doesNotKnowGotra: pDoesNotKnow,
                };
            })
            .filter((p) => p.name.length > 0);

        if (cleanParticipants.length === 0) {
            return res.status(400).json({
                success: false,
                message: "At least one participant with a valid name is required",
            });
        }

        // Validate booking date if provided
        let parsedBookingDate = new Date();
        if (orderDetails.bookingDate) {
            const candidate = new Date(orderDetails.bookingDate);
            if (!isNaN(candidate.getTime())) {
                parsedBookingDate = candidate;
            }
        }

        // Recompute price on server
        let pricingCalculation;
        try {
            pricingCalculation = await computeServerPrice({
                serviceId,
                serviceType,
                packageId,
                participantsCount: cleanParticipants.length,
                offerings,
                promoCode,
                userId: authenticatedUserId,
                isTarpanam: Boolean(
                    isTarpanam ||
                    (pooja && /t(h)?arpanam/i.test(String(pooja))) ||
                    (itemName && /t(h)?arpanam/i.test(String(itemName)))
                ),
            });
        } catch (priceErr) {
            return res.status(priceErr.statusCode || 400).json({
                success: false,
                message: priceErr.message || "Failed to calculate order pricing",
            });
        }

        const clientTotal = orderDetails.pricing?.total;
        if (clientTotal !== undefined && clientTotal !== null) {
            const clientVal = Number(clientTotal);
            if (Math.abs(clientVal - pricingCalculation.finalAmount) > 0.01) {
                return res.status(400).json({
                    success: false,
                    message: `Price mismatch: Client requested ₹${clientVal}, but server verified amount is ₹${pricingCalculation.finalAmount}.`,
                });
            }
        }

        // Create Razorpay Order
        let razorpayOrder;
        try {
            razorpayOrder = await createRazorpayOrder({
                amount: pricingCalculation.finalAmount,
                receipt: orderReceipt,
                notes: {
                    uniqueId: customUniqueId,
                },
            });
        } catch (rzpErr) {
            console.error("Razorpay order creation error:", rzpErr.message);
            return res.status(502).json({
                success: false,
                message: "Payment gateway error creating order. Please try again.",
            });
        }

        // Create pending Order in Mongo
        let createdOrder;
        try {
            createdOrder = await Order.create({
                pooja: pooja || itemName || "Sacred Ritual",
                serviceId: serviceId || null,
                serviceType: pricingCalculation.serviceType || serviceType || "POOJA",
                customer: authenticatedUserId,
                customerName: customerName || "",
                itemName: itemName || pooja || "Sacred Ritual",
                mobileNumber: mobileNumber || "",
                whatsappNumber: String(whatsappNumber).trim(),
                participants: cleanParticipants,
                gotra: doesNotKnowGotra ? "" : (gotra || ""),
                doesNotKnowGotra: Boolean(doesNotKnowGotra),
                wish: wish || "",
                bookingDate: parsedBookingDate,
                razorpayOrderId: razorpayOrder.id,
                uniqueId: customUniqueId,
                promoCode: promoCode || "",
                promoCodeId: pricingCalculation.promoCodeId,
                promo: promo || "",
                offerings: pricingCalculation.validatedOfferings,
                originalAmount: pricingCalculation.originalAmount,
                discountAmount: pricingCalculation.discountAmount,
                utmSource: utmSource || "Direct",
                utmMedium: utmMedium || "",
                utmCampaign: utmCampaign || "",
                utmTerm: utmTerm || "",
                utmContent: utmContent || "",
                referrer: referrer || "",
                landingPage: landingPage || "",
                pricing: {
                    basePrice: pricingCalculation.basePrice,
                    extraParticipantCount: pricingCalculation.extraParticipantCount,
                    extraParticipantAmount: pricingCalculation.extraParticipantFee,
                    offeringsAmount: pricingCalculation.offeringsTotal,
                    convenienceFee: 0,
                    panditFee: 0,
                    recordingFee: 0,
                    total: pricingCalculation.finalAmount,
                    currency: "INR",
                },
                paymentStatus: "pending",
                orderStatus: "created",
            });
        } catch (valErr) {
            console.error("Order creation validation error:", valErr.message);
            return res.status(400).json({
                success: false,
                message: valErr.message || "Invalid order details",
            });
        }

        // Save or update lead in pre_order_leads collection for admin pre-orders monitoring
        // Deduplicate by user (or mobileNumber) + serviceId (or serviceName) so same user + same puja doesn't create duplicate leads
        try {
            const leadFilter = {
                ...(authenticatedUserId ? { user: authenticatedUserId } : { mobileNumber: mobileNumber || "" }),
                ...(serviceId ? { serviceId } : { serviceName: itemName || pooja || "Sacred Ritual" }),
            };
            await PreOrderLead.findOneAndUpdate(
                leadFilter,
                {
                    $set: {
                        orderNumber: createdOrder.orderNumber || "",
                        user: authenticatedUserId,
                        userName: customerName || "",
                        mobileNumber: mobileNumber || "",
                        whatsappNumber: String(whatsappNumber).trim(),
                        email: req.user?.email || "",
                        serviceType: pricingCalculation.serviceType || serviceType || "Puja",
                        serviceId: serviceId || null,
                        serviceName: itemName || pooja || "Sacred Ritual",
                        packageName: orderDetails.packageName || (pricingCalculation.package ? pricingCalculation.package.name : "") || "Standard Package",
                        packageId: String(packageId || ""),
                        packagePrice: pricingCalculation.basePrice || 0,
                        totalAmount: pricingCalculation.finalAmount || 0,
                        preferredDate: parsedBookingDate ? parsedBookingDate.toISOString().split("T")[0] : "",
                        participants: cleanParticipants,
                        gotra: doesNotKnowGotra ? "" : (gotra || ""),
                        doesNotKnowGotra: Boolean(doesNotKnowGotra),
                        wish: wish || "",
                        offerings: pricingCalculation.validatedOfferings || [],
                        razorpayOrderId: razorpayOrder.id,
                        uniqueId: customUniqueId,
                        promoCode: promoCode || "",
                        promo: promo || "",
                        utmSource: utmSource || "Direct",
                        utmMedium: utmMedium || "",
                        utmCampaign: utmCampaign || "",
                        utmTerm: utmTerm || "",
                        utmContent: utmContent || "",
                        referrer: referrer || "",
                        landingPage: landingPage || "",
                    },
                },
                { upsert: true, new: true }
            );
        } catch (leadErr) {
            console.warn("[payment.controller] Failed to save pre-order lead:", leadErr.message);
        }

        // Auto-sync devotee name, mobile, and UTM attribution back to User collection
        if (authenticatedUserId) {
            try {
                const userUpdate = {};
                if (customerName && customerName.trim() && customerName !== "") {
                    userUpdate.name = customerName.trim();
                }
                const rawWa = whatsappNumber ? String(whatsappNumber).trim() : "";
                const cleanWa = rawWa.replace(/\D/g, "");
                const stdWa = cleanWa ? (cleanWa.startsWith("91") && cleanWa.length === 12 ? cleanWa : (cleanWa.length === 10 ? `91${cleanWa}` : cleanWa)) : "";

                const rawMob = mobileNumber ? String(mobileNumber).trim() : "";
                const cleanMob = rawMob.replace(/\D/g, "");
                const stdMobile = cleanMob ? (cleanMob.startsWith("91") && cleanMob.length === 12 ? cleanMob : (cleanMob.length === 10 ? `91${cleanMob}` : cleanMob)) : "";

                if (stdWa) userUpdate.whatsappNumber = stdWa;
                if (stdMobile) userUpdate.mobileNumber = stdMobile;
                if (utmSource && utmSource !== "Direct") {
                    userUpdate.utmSource = utmSource;
                    if (utmCampaign) userUpdate.utmCampaign = utmCampaign;
                }
                if (referrer) {
                    userUpdate.referrer = referrer;
                }
                if (landingPage) {
                    userUpdate.landingPage = landingPage;
                }
                if (Object.keys(userUpdate).length > 0) {
                    await User.findByIdAndUpdate(authenticatedUserId, { $set: userUpdate });
                }
            } catch (syncErr) {
                console.warn("[payment.controller] User profile auto-sync error:", syncErr.message);
            }
        }

        return res.status(200).json({
            success: true,
            message: "Payment order created successfully",
            data: {
                orderId: razorpayOrder.id,
                amount: razorpayOrder.amount,
                currency: razorpayOrder.currency,
                notes: razorpayOrder.notes,
                keyId: process.env.RAZORPAY_KEY_ID,
                dbOrderId: createdOrder._id,
                orderNumber: createdOrder.orderNumber,
            },
        });
    } catch (error) {
        console.error("Create Payment Order Error:", error);
        return res.status(500).json({
            success: false,
            message: "Failed to create payment order",
        });
    }
};

// VERIFY PAYMENT
export const verifyPayment = async (req, res) => {
    try {
        const {
            razorpayOrderId,
            razorpayPaymentId,
            razorpaySignature,
        } = req.body;

        if (!razorpayOrderId || !razorpayPaymentId || !razorpaySignature) {
            return res.status(400).json({
                success: false,
                message: "Payment verification details are required",
            });
        }

        const isValid = verifyRazorpayPayment({
            razorpayOrderId,
            razorpayPaymentId,
            razorpaySignature,
        });

        if (!isValid) {
            return res.status(400).json({
                success: false,
                message: "Invalid payment signature",
            });
        }

        // Fetch payment entity from Razorpay to guarantee authentic amount and status
        let fetchedPayment;
        try {
            fetchedPayment = await fetchRazorpayPayment(razorpayPaymentId);
        } catch (fetchErr) {
            console.error(`[verifyPayment] Razorpay API error fetching payment ${razorpayPaymentId}:`, fetchErr.message);
            return res.status(202).json({
                success: false,
                status: "inconclusive",
                message: "Payment verification is in progress with the payment gateway. Please check status shortly.",
                data: { razorpayOrderId, razorpayPaymentId },
            });
        }

        if (!fetchedPayment || !fetchedPayment.amount) {
            return res.status(202).json({
                success: false,
                status: "inconclusive",
                message: "Payment gateway returned pending payment details. Status check in progress.",
                data: { razorpayOrderId, razorpayPaymentId },
            });
        }

        // Check if an Order with that razorpayOrderId already exists
        const existingOrder = await Order.findOne({ razorpayOrderId });

        if (!existingOrder) {
            return res.status(404).json({
                success: false,
                message: "Order not found for the provided payment.",
            });
        }

        if (req.user && req.user.role !== "admin" && String(existingOrder.customer) !== String(req.user.id)) {
            return res.status(403).json({
                success: false,
                message: "Forbidden: access denied to requested order",
            });
        }

        const paymentStatus = fetchedPayment.status;

        if (paymentStatus === "captured") {
            const markResult = await markOrderPaid({ payment: fetchedPayment });

            if (markResult.status === "amount_mismatch") {
                return res.status(409).json({
                    success: false,
                    message: "Payment amount mismatch with order",
                });
            }

            const finalizedOrder = markResult.order || existingOrder;
            await sendOrderToNotifyPulse(finalizedOrder);

            return res.status(200).json({
                success: true,
                status: "captured",
                message: "Payment verified successfully",
                data: {
                    razorpayOrderId,
                    razorpayPaymentId,
                    orderId: finalizedOrder._id,
                    orderNumber: finalizedOrder.orderNumber,
                },
            });
        } else if (paymentStatus === "authorized") {
            await Order.updateOne(
                { _id: existingOrder._id, paymentStatus: { $ne: "paid" } },
                {
                    $set: {
                        paymentStatus: "authorized",
                        orderStatus: "confirmed",
                        "paymentDetails.transactionId": razorpayPaymentId,
                        "paymentDetails.paymentMethod": fetchedPayment.method || "Razorpay",
                        "paymentDetails.paymentDate": new Date(),
                    },
                }
            );

            return res.status(200).json({
                success: true,
                status: "authorized",
                message: "Payment authorized successfully",
                data: {
                    razorpayOrderId,
                    razorpayPaymentId,
                    orderId: existingOrder._id,
                    orderNumber: existingOrder.orderNumber,
                },
            });
        } else if (paymentStatus === "failed") {
            await Order.updateOne(
                { _id: existingOrder._id, paymentStatus: { $ne: "paid" } },
                { $set: { paymentStatus: "failed" } }
            );

            return res.status(400).json({
                success: false,
                status: "failed",
                message: fetchedPayment.error_description || "Payment failed at bank or gateway",
            });
        } else {
            // "pending" or unknown status: return 202 to guide client to bounded polling
            return res.status(202).json({
                success: false,
                status: "pending",
                message: "Payment is currently processing at payment gateway",
                data: {
                    razorpayOrderId,
                    razorpayPaymentId,
                    orderId: existingOrder._id,
                    orderNumber: existingOrder.orderNumber,
                },
            });
        }
    } catch (error) {
        console.error("Verify Payment Error:", error);
        return res.status(500).json({
            success: false,
            message: "Payment verification failed",
        });
    }
};
