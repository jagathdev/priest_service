import ContentManager from "@/components/admin/ContentManager";

/** Module-level stable reference — inline arrays in the component body change every render and break filter memoization. */

const PUJA_ADMIN_FILTER_GROUPS = [
  {
    label: "Deity",
    options: [
      { value: "All" },
      { value: "Ganapathi", keywords: ["ganapathi", "ganesh", "ganesha", "vinayaka"] },
      { value: "Lakshmi", keywords: ["lakshmi", "laxmi"] },
      { value: "Shiva", keywords: ["shiva", "mahadev"] },
      { value: "Vishnu", keywords: ["vishnu", "narayan"] },
      { value: "Hanuman", keywords: ["hanuman", "anjaneya"] },
      { value: "Durga", keywords: ["durga", "devi", "kali"] },
      { value: "Saraswati", keywords: ["saraswati", "saraswathi"] },
    ],
  },
  {
    label: "Tithis",
    options: [
      { value: "All" },
      { value: "Ekadashi", keywords: ["ekadashi"] },
      { value: "Purnima", keywords: ["purnima", "poornima"] },
      { value: "Amavasya", keywords: ["amavasya"] },
      { value: "Pradosh", keywords: ["pradosh", "pradosham"] },
      { value: "Navami", keywords: ["navami"] },
    ],
  },
  {
    label: "Dosha",
    options: [
      { value: "All" },
      { value: "Mangal Dosha", keywords: ["mangal", "manglik"] },
      { value: "Kala Sarpa", keywords: ["kala sarpa", "kalasarpa"] },
      { value: "Pitru Dosha", keywords: ["pitru", "pitra"] },
      { value: "Shani Dosha", keywords: ["shani", "sade sati"] },
    ],
  },
  {
    label: "Benefits",
    options: [
      { value: "All" },
      { value: "Prosperity", keywords: ["prosperity", "wealth", "money"] },
      { value: "Protection", keywords: ["protection", "safety"] },
      { value: "Peace", keywords: ["peace", "shanti"] },
      { value: "Health", keywords: ["health", "healing"] },
      { value: "Career", keywords: ["career", "job", "business"] },
      { value: "Marriage", keywords: ["marriage", "wedding"] },
    ],
  },
];

export default function AdminPujasPage() {
  const fields = [
    // ── 1. Basic & Header Info ──
    {
      name: "title",
      label: "Main Title",
      type: "text",
      required: true,
      placeholder: "e.g. Rameshwaram Tarpanam",
      section: "Basic & Header Info",
    },
    {
      name: "shortTitle",
      label: "Short Title (Centered Top Tag)",
      type: "text",
      placeholder: "e.g. Sacred Ancestral Offering",
      section: "Basic & Header Info",
    },
    {
      name: "badge",
      label: "Badge (e.g. Special Event)",
      type: "text",
      placeholder: "Special Event / Recommended",
      section: "Basic & Header Info",
    },
    {
      name: "status",
      label: "Status",
      type: "select",
      options: ["active", "inactive"],
      placeholder: "active",
      section: "Basic & Header Info",
    },
    {
      name: "slug",
      label: "Slug (URL identifier)",
      type: "text",
      placeholder: "e.g. rameshwaram-tarpanam",
      section: "Basic & Header Info",
    },
    {
      name: "buttonText",
      label: "Primary Button Text",
      type: "text",
      placeholder: "Book Now / Participate",
      section: "Basic & Header Info",
    },
    {
      name: "highlightTags",
      label: "Highlight Tags (comma separated)",
      type: "array",
      placeholder: "Shani Dosha, Sade Sati, Career and financial growth",
      section: "Basic & Header Info",
    },
    {
      name: "conductedCount",
      label: "Pujas Conducted Count",
      type: "text",
      placeholder: "10K+",
      section: "Basic & Header Info",
    },
    {
      name: "conductedLabel",
      label: "Conducted Label",
      type: "text",
      placeholder: "pujas conducted",
      section: "Basic & Header Info",
    },
    {
      name: "displayOrder",
      label: "Display Order",
      type: "number",
      placeholder: "1",
      section: "Basic & Header Info",
    },
    {
      name: "scheduleWeekday",
      label: "Recurring Weekday (Auto-Date)",
      type: "select",
      options: [
        "Monday",
        "Tuesday",
        "Wednesday",
        "Thursday",
        "Friday",
        "Saturday",
        "Sunday",
      ],
      section: "Basic & Header Info",
    },
    {
      name: "ratingValue",
      label: "Rating (e.g. 4.9)",
      type: "number",
      placeholder: "4.9",
      section: "Basic & Header Info",
    },
    {
      name: "reviewsCount",
      label: "Reviews Count (e.g. 20K+)",
      type: "text",
      placeholder: "20K+",
      section: "Basic & Header Info",
    },

    // ── 2. Media & Banners ──
    {
      name: "imageUrl",
      label: "Main Banner Image URL",
      type: "url",
      placeholder: "https://example.com/banner.jpg",
      section: "Media & Banners",
    },
    {
      name: "additionalImages",
      label: "Additional Banner Image URLs (Carousel)",
      type: "array-string",
      placeholder: "https://example.com/banner-extra.jpg",
      section: "Media & Banners",
    },
    {
      name: "gallery",
      label: "Gallery Image URLs",
      type: "array-string",
      placeholder: "https://example.com/gallery.jpg",
      section: "Media & Banners",
    },
    {
      name: "videoUrl",
      label: "Puja / Homa Video (Upload max 20 MB or Video Link)",
      type: "video",
      placeholder: "https://example.com/video.mp4 or YouTube / Vimeo link",
      section: "Media & Banners",
    },

    // ── 3. Trust & Assurances ──
    {
      name: "trustBadges",
      label: "Trust Highlights (Strip below Banner)",
      type: "array-string",
      placeholder: "e.g. Pooja recording shared within 48 hours",
      section: "Trust & Assurances",
    },

    // ── 4. Schedule & Muhurat ──
    {
      name: "date",
      label: "Puja Date (DD-MM-YYYY)",
      type: "date-ddmmyyyy",
      section: "Schedule & Muhurat",
    },
    {
      name: "time",
      label: "Puja Time (e.g. 06:00 PM / 10:30 AM)",
      type: "text",
      placeholder: "e.g. 06:00 PM or 10:30 AM",
      section: "Schedule & Muhurat",
    },
    {
      name: "subtitle",
      label: "Date Occasion / Ceremony Tag (e.g. Beside Date)",
      type: "text",
      placeholder: "e.g. Sacred Ancestral Offering",
      section: "Schedule & Muhurat",
    },
    {
      name: "eventDateTime",
      label: "Countdown Date & Time",
      type: "datetime-local",
      placeholder: "2026-04-19T18:30",
      section: "Schedule & Muhurat",
    },
    {
      name: "showTimer",
      label: "Show Countdown Timer",
      type: "checkbox",
      placeholder: "Show live countdown timer on page",
      section: "Schedule & Muhurat",
    },
    {
      name: "devoteeCount",
      label: "Devotee Bookings Count (Displayed Beside Timer)",
      type: "text",
      placeholder: "e.g. 150 or 150+ Devotees",
      section: "Schedule & Muhurat",
    },

    // ── 4. Temple & Location ──
    {
      name: "templeVenue",
      label: "Temple Venue Name",
      type: "text",
      placeholder: "e.g. Shri Gajalakshmi Temple",
      section: "Temple & Location",
    },
    {
      name: "location",
      label: "Location State / City",
      type: "text",
      placeholder: "e.g. Tamil Nadu, Rameshwaram",
      section: "Temple & Location",
    },
    {
      name: "templeImage",
      label: "Temple Image URL",
      type: "url",
      placeholder: "https://example.com/temple.jpg",
      section: "Temple & Location",
    },
    {
      name: "templeLocation",
      label: "Temple Location (Details Section Address)",
      type: "text",
      placeholder: "e.g. Rameshwaram, Tamil Nadu",
      section: "Temple & Location",
    },
    {
      name: "templeNote",
      label: "Temple Significance Note",
      type: "textarea",
      placeholder: "Short temple significance or venue note.",
      section: "Temple & Location",
    },

    // ── 5. Packages & Pricing (INR Only) ──
    {
      name: "packages",
      label: "Packages (INR)",
      type: "array-object",
      section: "Packages & Pricing",
      objectSchema: [
        {
          name: "name",
          label: "Package Name",
          type: "select",
          options: [
            "Group Puja",
            "Individual Puja",
            "Couple Puja",
            "Partner Puja",
            "Family Puja",
            "Family + Bhog",
            "Joint Family + Bhog",
          ],
        },
        {
          name: "devoteeCount",
          label: "Devotee Count (e.g. 1, 2, 3, 4)",
          type: "number",
          placeholder: "e.g. 3 (number of participant inputs)",
        },
        {
          name: "ancestorCount",
          label: "Ancestor Count (Tarpanam only, e.g. 4, 8)",
          type: "number",
          placeholder: "e.g. 8 (number of ancestor inputs)",
        },

        {
          name: "priceINR",
          label: "Selling Price (INR ₹)",
          type: "number",
          placeholder: "Selling Price in INR (e.g. 2500)",
        },
        {
          name: "imageUrl",
          label: "Package Image (Auto-selected)",
          type: "url",
          placeholder: "e.g. /images/package_family.png",
        },
        {
          name: "listPriceINR",
          label: "List Price / MRP (INR ₹)",
          type: "number",
          placeholder: "List Price in INR (struck out if > selling price)",
        },
        {
          name: "discountPercent",
          label: "Discount Badge (e.g. 50% OFF)",
          type: "text",
          placeholder: "e.g. 50% OFF or 50%",
        },


      ],
    },
    {
      name: "offerings",
      label: "Prasadam & Offerings (INR)",
      type: "array-object",
      section: "Packages & Pricing",
      objectSchema: [
        { name: "name", label: "Offering Name", type: "text", placeholder: "e.g. Special Prasadam Box" },
        { name: "priceINR", label: "Selling Price (INR ₹)", type: "number", placeholder: "Selling Price in INR (e.g. 501)" },
        { name: "listPriceINR", label: "List Price / MRP (INR ₹)", type: "number", placeholder: "List Price in INR (struck out if > selling price)" },
        { name: "description", label: "Description", type: "textarea", placeholder: "Offering details" },
        { name: "imageUrl", label: "Image URL", type: "url", placeholder: "https://example.com/offering.jpg" },
        { name: "badge", label: "Badge (Optional)", type: "text", placeholder: "e.g. Popular, Sacred" },
      ],
    },

    // ── 6. About & Sacred Details ──
    {
      name: "whenToDo",
      label: "When to do this Homa / Puja? (Occasions & Signs)",
      type: "array-object",
      section: "About & Sacred Details",
      objectSchema: [
        { name: "title", label: "Title / Life Concern (e.g. Obstacles & Negative Influences)", type: "text", placeholder: "e.g. Obstacles & Negative Influences" },
        { name: "description", label: "Description / Problem Signs", type: "textarea", placeholder: "e.g. Efforts blocked, and a feeling that something is holding you back." },
      ],
    },
    {
      name: "howToBook",
      label: "How to Book Steps",
      type: "array-object",
      section: "About & Sacred Details",
      objectSchema: [
        { name: "stepNumber", label: "Step # (e.g. 1, 2, 3)", type: "number", placeholder: "1" },
        { name: "title", label: "Step Title (e.g. Choose, Book)", type: "text", placeholder: "e.g. Choose" },
        { name: "description", label: "Step Description", type: "textarea", placeholder: "Explain what happens in this step..." },
      ],
    },
    {
      name: "description",
      label: "Short Description (Hero Summary)",
      type: "textarea",
      placeholder: "Short summary shown in the top hero section...",
      section: "About & Sacred Details",
    },
    {
      name: "about",
      label: "About Puja (In-depth Overview)",
      type: "textarea",
      placeholder: "Detailed explanation of the puja history and spiritual significance...",
      section: "About & Sacred Details",
    },
    {
      name: "ritualSummary",
      label: "Ritual Summary / Highlights",
      type: "textarea",
      placeholder: "Summary of ritual proceedings and sacred chantings...",
      section: "About & Sacred Details",
    },
    {
      name: "inclusions",
      label: "What Will You Receive (Inclusions)",
      type: "array-object",
      section: "About & Sacred Details",
      objectSchema: [
        { name: "title", label: "Title", type: "text", placeholder: "e.g. Sankalpa in Your Name" },
        { name: "description", label: "Description", type: "textarea", placeholder: "e.g. Personalized sankalpam performed with your Name & Gotra..." },
      ],
    },
    {
      name: "benefits",
      label: "Puja Benefits",
      type: "array-object",
      section: "About & Sacred Details",
      objectSchema: [
        { name: "title", label: "Benefit Title", type: "text", placeholder: "e.g. Removes Ancestral Doshas" },
        { name: "description", label: "Benefit Description", type: "textarea", placeholder: "Detailed benefit description..." },
      ],
    },
    {
      name: "process",
      label: "Puja Procedure / Steps",
      type: "array-object",
      section: "About & Sacred Details",
      objectSchema: [
        { name: "title", label: "Step Title", type: "text", placeholder: "e.g. Sankalpam & Ganesha Puja" },
        { name: "description", label: "Step Description", type: "textarea", placeholder: "How this step is performed..." },
      ],
    },

    // ── 7. Vedic Filters & Categorization ──
    {
      name: "deity",
      label: "Deity",
      type: "select",
      options: ["Ganapathi", "Lakshmi", "Shiva", "Vishnu", "Hanuman", "Durga", "Saraswati"],
      section: "Vedic Filters",
    },
    {
      name: "tithis",
      label: "Tithis",
      type: "select",
      options: ["Ekadashi", "Purnima", "Amavasya", "Pradosh", "Navami"],
      section: "Vedic Filters",
    },
    {
      name: "dosha",
      label: "Dosha",
      type: "select",
      options: ["Mangal Dosha", "Kala Sarpa", "Pitru Dosha", "Shani Dosha"],
      section: "Vedic Filters",
    },
    {
      name: "benefit",
      label: "Primary Benefit",
      type: "select",
      options: ["Prosperity", "Protection", "Peace", "Health", "Career", "Marriage"],
      section: "Vedic Filters",
    },
    {
      name: "filterLocation",
      label: "Location State (Filter)",
      type: "select",
      options: ["Tamil Nadu", "Karnataka", "Kerala", "Uttar Pradesh", "Andhra Pradesh", "Rajasthan"],
      section: "Vedic Filters",
    },

    // ── 8. FAQs & Page Ordering ──
    {
      name: "faq",
      label: "Frequently Asked Questions",
      type: "array-object",
      section: "FAQs & Layout",
      objectSchema: [
        { name: "question", label: "Question", type: "text", placeholder: "e.g. Do I need to be physically present?" },
        { name: "answer", label: "Answer", type: "textarea", placeholder: "Detailed answer for devotees..." },
      ],
    },
    {
      name: "recommendedHomaIds",
      label: "Recommended Homas",
      type: "reference-array",
      referenceEndpoint: `${process.env.NEXT_PUBLIC_API_BASE_URL || ""}/api/homas`,
      referenceLabelField: "title",
      section: "FAQs & Layout",
    },
    {
      name: "sectionOrder",
      label: "Frontend Section Order",
      type: "section-order",
      options: ["about", "benefits", "process", "temple", "packages", "reviews", "faqs", "recommendations"],
      section: "FAQs & Layout",
    },
  ];

  return (
    <ContentManager
      type="puja"
      title="Pujas"
      fields={fields as any}
      searchFields={["title", "shortTitle", "description", "location", "slug", "badge"]}
      filterGroups={PUJA_ADMIN_FILTER_GROUPS}
      dynamicPujaLocationFromItems
    />
  );
}
