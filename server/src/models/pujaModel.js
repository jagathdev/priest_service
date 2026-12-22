import mongoose from "mongoose";

// TODO: Collections Audit
// Live Flow Collections in use:
// - 'pujas' (Puja model in pujaModel.js) -> used by live browsing, detail pages, and checkout/pricing
// - 'homas' (Homa model in homaModel.js) -> used by live homa flow
// Legacy Collections (kept for backward compatibility with fallback references):
// - 'poojas' (Pooja model in Pooja.js)
// - 'services' (Service model in Service.js)

const benefitSchema = new mongoose.Schema({
  title: { type: String, default: "" },
  description: { type: String, default: "" },
}, { _id: false });

const processSchema = new mongoose.Schema({
  title: { type: String, default: "" },
  description: { type: String, default: "" },
}, { _id: false });

const faqSchema = new mongoose.Schema({
  question: { type: String, default: "" },
  answer: { type: String, default: "" },
}, { _id: false });

const packageSchema = new mongoose.Schema({
  name: { type: String, default: "" },
  imageUrl: { type: String, default: "" },
  devoteeCount: { type: String, default: "" },
  ancestorCount: { type: String, default: "" },
  priceINR: { type: Number, default: 0 },
  listPriceINR: { type: Number, default: 0 },
  priceUSD: { type: Number, default: 0 },
  priceMYR: { type: Number, default: 0 },
  description: { type: String, default: "" },
  discountPercent: { type: String, default: "" },
}, { _id: false });

const howToBookStepSchema = new mongoose.Schema({
  stepNumber: { type: Number, default: 1 },
  title: { type: String, default: "" },
  description: { type: String, default: "" },
}, { _id: false });

const whenToDoSchema = new mongoose.Schema({
  title: { type: String, default: "" },
  description: { type: String, default: "" },
}, { _id: false });

const offeringSchema = new mongoose.Schema({
  name: { type: String, default: "" },
  priceINR: { type: Number, default: 0 },
  description: { type: String, default: "" },
  imageUrl: { type: String, default: "" },
  badge: { type: String, default: "" },
});

const pujaSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: [true, "Puja title is required"],
      trim: true,
    },
    productId: { type: Number },
    status: {
      type: String,
      enum: ["active", "inactive"],
      default: "active",
    },
    slug: { type: String, default: "" },
    shortTitle: { type: String, default: "" },
    highlightTags: { type: [String], default: [] },
    conductedCount: { type: String, default: "10K+" },
    conductedLabel: { type: String, default: "pujas conducted" },
    displayOrder: { type: Number, default: 999 },
    ratingValue: { type: Number, default: 4.9 },
    lastModifiedBy: { type: String, default: "" },
    lastModifiedByEmail: { type: String, default: "" },
    lastModifiedAt: { type: Date, default: null },
    reviewsCount: { type: String, default: "20K+" },
    subtitle: { type: String, default: "" },
    badge: { type: String, default: "" },
    description: { type: String, default: "" },
    imageUrl: { type: String, default: "" },
    additionalImages: [{ type: String }],
    videoUrl: { type: String, default: '' },
    videoTitle: { type: String, default: '' },
    location: { type: String, default: "" },
    templeVenue: { type: String, default: "" },
    templeImage: { type: String, default: "" },
    templeNote: { type: String, default: "" },

    // Filters
    deity: { type: String, default: "" },
    tithis: { type: String, default: "" },
    dosha: { type: String, default: "" },
    benefit: { type: String, default: "" },
    filterLocation: { type: String, default: "" },

    // Dates & Display
    date: { type: String, default: "" },
    time: { type: String, default: "" },
    eventDateTime: { type: String, default: "" },
    showTimer: { type: Boolean, default: true },
    devoteeCount: { type: String, default: "150" },

    // Pricing (Selling Price & List Price)
    priceINR: { type: Number, default: 0 },
    listPriceINR: { type: Number, default: 0 },
    listPrice: { type: Number, default: 0 },
    sellingPrice: { type: Number, default: 0 },
    buttonText: { type: String, default: "" },

    // SEO
    metaTitle: { type: String, default: "" },
    metaDescription: { type: String, default: "" },
    metaKeywords: { type: String, default: "" },

    // Details Content
    heroTitle: { type: String, default: "" },
    heroSubtitle: { type: String, default: "" },
    strengthFor: { type: String, default: "" },
    ritualSummary: { type: String, default: "" },
    about: { type: String, default: "" },
    templeLocation: { type: String, default: "" },

    // Arrays & Nested Structures
    gallery: [{ type: String }],
    benefits: [benefitSchema],
    process: [processSchema],
    inclusions: [{ type: mongoose.Schema.Types.Mixed }],
    faq: [faqSchema],
    packages: [packageSchema],
    howToBook: [howToBookStepSchema],
    whenToDo: [whenToDoSchema],
    offerings: [offeringSchema],
    recommendedHomaIds: [{ type: String }],
    sectionOrder: [{ type: String }],
    trustBadges: [{ type: String }],
  },
  {
    timestamps: true,
  }
);

const Puja = mongoose.model("Puja", pujaSchema);

export default Puja;
