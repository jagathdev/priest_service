import mongoose from "mongoose";
import Counter from "./Counter.js";

const participantSchema = new mongoose.Schema(
    {
        name: {
            type: String,
            required: true,
            trim: true,
        },
        gotra: {
            type: String,
            default: "",
            trim: true,
        },
        doesNotKnowGotra: {
            type: Boolean,
            default: false,
        },
        role: {
            type: String,
            enum: ["devotee", "karta", "ancestor", "participant"],
            default: "participant",
        },
        isAncestor: {
            type: Boolean,
            default: false,
        },
    },
    {
        _id: false,
    }
);

const orderSchema = new mongoose.Schema(
    {
        orderNumber: {
            type: String,
            unique: true
        },
        isManual: {
            type: Boolean,
            default: false,
        },
        source: {
            type: String,
            default: "online",
        },
        pooja: {
            type: String,
            trim: true,
        },
        serviceId: {
            type: mongoose.Schema.Types.ObjectId,
            required: false,
            refPath: 'serviceType'
        },
        serviceType: {
            type: String,
            required: false,
            enum: ['Pooja', 'Homa', 'Puja', 'pooja', 'homa', 'puja', 'POOJA', 'HOMA']
        },
        customer: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true
        },
        customerName: {
            type: String,
            trim: true,
        },
        itemName: {
            type: String,
            trim: true,
        },
        mobileNumber: {
            type: String,
            trim: true,
        },
        whatsappNumber: {
            type: String,
            required: true,
            trim: true,
        },
        participants: {
            type: [participantSchema],
            required: true,
            validate: {
                validator: (participants) => participants.length >= 1,
                message: "At least one participant is required",
            },
        },
        gotra: {
            type: String,
            default: "",
            trim: true,
        },
        doesNotKnowGotra: {
            type: Boolean,
            default: false,
        },
        wish: {
            type: String,
            default: "",
            trim: true,
        },
        offerings: [
            {
                name: { type: String, trim: true },
                priceINR: { type: Number, default: 0 },
                description: { type: String, default: "" },
                imageUrl: { type: String, default: "" },
            },
        ],
        isTarpanam: {
            type: Boolean,
            default: false,
        },
        pricing: {
            basePrice: { type: Number, default: 0 },
            extraParticipantCount: { type: Number, default: 0 },
            extraParticipantAmount: { type: Number, default: 0 },
            extraAncestorCount: { type: Number, default: 0 },
            extraAncestorAmount: { type: Number, default: 0 },
            offeringsAmount: { type: Number, default: 0 },
            convenienceFee: { type: Number, default: 0 },
            panditFee: { type: Number, default: 0 },
            recordingFee: { type: Number, default: 0 },
            total: { type: Number, required: true }, // stored in rupees
            currency: { type: String, default: "INR" },
        },
        bookingDate: {
            type: Date,
            required: true,
        },
        paymentDetails: {
            transactionId: { type: String, trim: true },
            paymentMethod: { type: String, trim: true },
            paymentDate: { type: Date },
        },
        razorpayOrderId: {
            type: String,
            unique: true,
            sparse: true
        },
        uniqueId: {
            type: String,
            index: true,
            sparse: true
        },
        promoCode: { type: String, default: "" },
        promoCodeId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "PromoCode",
            default: null,
        },
        originalAmount: { type: Number, default: 0 }, // stored in rupees
        discountAmount: { type: Number, default: 0 }, // stored in rupees
        paymentStatus: {
            type: String,
            enum: ["pending", "paid", "failed", "refunded"],
            default: "pending",
        },
        orderStatus: {
            type: String,
            enum: ["created", "confirmed", "scheduled", "performed", "completed", "cancelled", "refunded", "refund"],
            default: "created",
        },
        scheduledDate: { type: Date, default: null },
        performedDate: { type: Date, default: null },
        videoLink: { type: String, default: "" },
        feedback: {
            rating: { type: Number, default: null },
            ratingLabel: { type: String, default: "" },
            review: { type: String, default: "" },
            submittedAt: { type: Date, default: null },
        },
        feedbacks: [
            {
                feedbackId: { type: mongoose.Schema.Types.ObjectId, ref: "Feedback" },
                rating: { type: Number, required: true },
                ratingLabel: { type: String, default: "" },
                review: { type: String, default: "" },
                submittedAt: { type: Date, default: Date.now },
            },
        ],
        // Marketing & Attribution Tracking
        utmSource: { type: String, default: "Direct", trim: true, index: true },
        utmMedium: { type: String, default: "", trim: true },
        utmCampaign: { type: String, default: "", trim: true },
        utmTerm: { type: String, default: "", trim: true },
        utmContent: { type: String, default: "", trim: true },
        referrer: { type: String, default: "", trim: true },
        landingPage: { type: String, default: "", trim: true },
        promo: { type: String, default: "", trim: true }, // Tracking query param (e.g. ?promo=instagram_bio)
        // Prasad Delivery Address (for Homas)
        deliveryAddress: {
            fullName: { type: String, default: "", trim: true },
            phone: { type: String, default: "", trim: true },
            addressLine1: { type: String, default: "", trim: true },
            addressLine2: { type: String, default: "", trim: true },
            city: { type: String, default: "", trim: true },
            state: { type: String, default: "", trim: true },
            pincode: { type: String, default: "", trim: true },
            landmark: { type: String, default: "", trim: true },
            submittedAt: { type: Date, default: null },
        },
    },
    {
        timestamps: true,
    }
);

orderSchema.index({ customer: 1, createdAt: -1 });

orderSchema.pre('save', async function () {
    if (this.isNew && !this.orderNumber) {
        const counter = await Counter.findByIdAndUpdate(
            { _id: 'orderNumber' },
            { $inc: { seq: 1 } },
            { returnDocument: 'after', upsert: true }
        );
        this.orderNumber = `PS-${new Date().getFullYear()}-${String(counter.seq).padStart(6, '0')}`;
    }
});

const Order = mongoose.models.Order || mongoose.model("Order", orderSchema);

export default Order;