import "dotenv/config";
import axios from "axios";
import WhatsAppConsent from "../models/whatsAppConsent.js";

export const NOTIFYPULSE_SITE_NAME = "priestservices";

export const WHATSAPP_STATIC_CONFIG = {
    BRAND_NAME: "AstroVed Priest Services!",
    WEBSITE_LINK: "https://priestservices.astroved.com",
    ORDER_LINK_BASE: "https://priestservices.astroved.com/account?tab=bookings",
    SUPPORT_CONTACT: "+91 9677391108",
};

const formatCutoffDate = (dateInput) => {
    if (!dateInput) return "";
    const d = new Date(dateInput);
    if (isNaN(d.getTime())) return "";
    d.setDate(d.getDate() - 2);
    return d.toLocaleDateString("en-IN", {
        weekday: "long",
        day: "2-digit",
        month: "short",
        year: "numeric",
    });
};

export const WHATSAPP_EVENTS = {
    USER_REGISTRATION: "user_registration",
    ORDER_CONFIRM: "order_confirmation",
    ORDER_SCHEDULE: "event_scheduled",
    ORDER_COMPLETE: "order_complete",
};

export const lookupNetcoreTemplate = async (eventName, fallbackTemplate = "") => {
    try {
        const res = await fetch("https://notifypulse.astroved.com/api/netcore/template-lookup", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                site_name: NOTIFYPULSE_SITE_NAME,
                event_name: eventName,
            }),
        });
        if (!res.ok) {
            console.warn(`[WhatsApp] Template lookup failed (${res.status}) for ${eventName}`);
            return fallbackTemplate;
        }
        const json = await res.json();
        const tplName = json?.data?.template_name;
        if (json?.success && tplName) {
            return tplName;
        }
        return fallbackTemplate;
    } catch (err) {
        console.warn(`[WhatsApp] Template lookup error for ${eventName}:`, err.message);
        return fallbackTemplate;
    }
};

export const normalizeMobile = (value) => {
    let clean = String(value ?? "").replace(/\D/g, "");
    if (clean.length === 11 && clean.startsWith("0")) {
        clean = clean.slice(1);
    }
    // If standard 10-digit number, prepend 91
    if (clean.length === 10) {
        clean = `91${clean}`;
    }
    return clean;
};

const getConfig = () => {
    const config = {
        token: process.env.WHATSAPP_API_TOKEN,
        messageUrl: process.env.WHATSAPP_API_URL,
        optInUrl: process.env.WHATSAPP_OPTIN_URL,
        source: process.env.WHATSAPP_SOURCE,
        template: process.env.NETCORE_ORDER_TEMPLATE || "zoomlink",
    };

    const missing = Object.entries(config)
        .filter(([key, value]) => key !== "template" && !value)
        .map(([key]) => key);

    if (missing.length) {
        throw new Error(
            `Missing WhatsApp environment variables: ${missing.join(", ")}`
        );
    }

    return config;
};

const postToNetcore = async (url, payload) => {
    const { token } = getConfig();

    const response = await axios.post(url, payload, {
        headers: {
            Authorization: `Bearer ${token.trim()}`,
            "Content-Type": "application/json",
            Accept: "application/json",
        },
    });

    return response.data;
};

const validateMobile = (number) => {
    const mobile = normalizeMobile(number);

    if (!/^[1-9]\d{5,14}$/.test(mobile)) {
        throw new Error("Provide a valid mobile number with country code");
    }

    return mobile;
};

// Register opt-in only after the customer explicitly agrees.
export const registerWhatsAppOptIn = async ({
    mobileNumber,
    consent,
    source = "WEB",
    userAgent = "PriestServices",
}) => {
    if (consent !== true) {
        throw new Error("Customer consent is required");
    }

    const mobile = validateMobile(mobileNumber);
    const { optInUrl } = getConfig();

    const existing = await WhatsAppConsent.findOne({
        mobileNumber: mobile,
        optedIn: true,
    });

    if (existing) {
        return {
            success: true,
            alreadyOptedIn: true,
            mobileNumber: mobile,
        };
    }

    let result;

    try {
        result = await postToNetcore(optInUrl, {
            type: "optin",
            recipients: [
                {
                    recipient: mobile,
                    source,
                    user_agent: userAgent,
                },
            ],
        });
    } catch (error) {
        console.error(
            "Netcore opt-in request failed:",
            error.response?.data || error.message
        );

        throw new Error(
            error.response?.data?.error?.message ||
            "Netcore opt-in request failed"
        );
    }

    const status = String(result?.status || "").toLowerCase();
    const errorCode = String(result?.error?.code || "");
    const errorMessage = String(result?.error?.message || "");

    const alreadyExists =
        status === "failure" &&
        errorCode === "8005" &&
        /optin already found/i.test(errorMessage);

    if (status !== "success" && !alreadyExists) {
        throw new Error(
            errorMessage || "Netcore did not confirm opt-in"
        );
    }

    // Record locally after provider success or a confirmed existing
    // opt-in response, provided customer consent was explicitly obtained.
    await WhatsAppConsent.findOneAndUpdate(
        { mobileNumber: mobile },
        {
            $set: {
                mobileNumber: mobile,
                optedIn: true,
                consentedAt: new Date(),
                source,
            },
        },
        {
            upsert: true,
            returnDocument: "after",
            runValidators: true,
        }
    );

    return {
        success: true,
        alreadyOptedIn: alreadyExists,
        mobileNumber: mobile,
    };
};

// Send the approved zoomlink template.
export const sendOrderConfirmation = async ({
    mobileNumber,
    orderId,
}) => {
    const mobile = validateMobile(mobileNumber);

    if (!orderId) {
        throw new Error("Order ID is required");
    }

    const { messageUrl, source, template: fallbackTemplate } = getConfig();
    const template = await lookupNetcoreTemplate(WHATSAPP_EVENTS.ORDER_CONFIRM, fallbackTemplate);

    // Ensure opt-in asynchronously in the background so it does not block immediate message sending
    WhatsAppConsent.findOne({ mobileNumber: mobile, optedIn: true })
        .then((consent) => {
            if (!consent) {
                return registerWhatsAppOptIn({
                    mobileNumber: mobile,
                    consent: true,
                    source: "WEB",
                    userAgent: "PriestServices",
                }).catch((optInErr) => {
                    console.warn("[WhatsApp] Background opt-in notice:", optInErr.message);
                    return WhatsAppConsent.findOneAndUpdate(
                        { mobileNumber: mobile },
                        {
                            $set: {
                                mobileNumber: mobile,
                                optedIn: true,
                                consentedAt: new Date(),
                                source: "WEB",
                            },
                        },
                        { upsert: true }
                    );
                });
            }
        })
        .catch((err) => {
            console.warn("[WhatsApp] Opt-in lookup check notice:", err.message);
        });

    await ensureWhatsAppOptIn(mobile);

    const payload = {
        message: [
            {
                recipient_whatsapp: mobile,
                recipient_type: "individual",
                message_type: "media_template",
                source,
                type_template: [
                    {
                        name: template,
                        attributes: ["AstroVed", String(orderId)],
                        language: {
                            locale: "en",
                            policy: "deterministic",
                        },
                    },
                ],
            },
        ],
    };

    try {
        const result = await postToNetcore(messageUrl, payload);

        // console.log(
        //     "Netcore order confirmation:",
        //     JSON.stringify(result, null, 2)
        // );

        if (String(result?.status || "").toLowerCase() !== "success") {
            throw new Error(
                result?.message || "Netcore rejected the message request"
            );
        }

        return {
            accepted: true,
            messageId: result?.data?.id || null,
            providerResponse: result,
        };
    } catch (error) {
        console.error(
            "WhatsApp order confirmation failed:",
            error.response?.data || error.message
        );

        throw new Error(
            error.response?.data?.error?.message ||
            error.response?.data?.message ||
            error.message ||
            "WhatsApp order confirmation failed"
        );
    }
};

export const registerWhatsAppOptOut = async ({ mobileNumber }) => {
    const mobile = validateMobile(mobileNumber);
    await WhatsAppConsent.findOneAndUpdate(
        { mobileNumber: mobile },
        {
            $set: {
                mobileNumber: mobile,
                optedIn: false,
                optedOutAt: new Date(),
            },
        },
        { upsert: true, returnDocument: "after" }
    );

    return {
        success: true,
        optedIn: false,
        mobileNumber: mobile,
    };
};

const ensureWhatsAppOptIn = async (mobile) => {
    try {
        const consent = await WhatsAppConsent.findOne({ mobileNumber: mobile, optedIn: true });
        if (!consent) {
            await registerWhatsAppOptIn({
                mobileNumber: mobile,
                consent: true,
                source: "WEB",
                userAgent: "PriestServices",
            }).catch((optInErr) => {
                console.warn("[WhatsApp] Opt-in notice:", optInErr.message);
                return WhatsAppConsent.findOneAndUpdate(
                    { mobileNumber: mobile },
                    {
                        $set: {
                            mobileNumber: mobile,
                            optedIn: true,
                            consentedAt: new Date(),
                            source: "WEB",
                        },
                    },
                    { upsert: true, returnDocument: "after" }
                );
            });
        }
    } catch (err) {
        console.warn("[WhatsApp] Opt-in lookup check notice:", err.message);
    }
};

export const sendEventWhatsAppTemplate = async ({
    mobileNumber,
    eventName,
    values = [],
}) => {
    try {
        if (!mobileNumber) return null;
        const mobile = validateMobile(mobileNumber);
        const { messageUrl, template: fallbackTemplate } = getConfig();
        const template = await lookupNetcoreTemplate(eventName, fallbackTemplate);
        if (!template) {
            console.warn(`[WhatsApp] No template found for event: ${eventName}`);
            return null;
        }

        const payload = {
            message: [
                {
                    recipient_whatsapp: mobile,
                    message_type: "template",
                    recipient_type: "individual",
                    type_template: [
                        {
                            name: template,
                            attributes: values.map((v) => String(v ?? "")),
                            language: {
                                locale: "en",
                                policy: "deterministic",
                            },
                        },
                    ],
                },
            ],
        };

        const response = await postToNetcore(messageUrl, payload);
        // console.log(`[WhatsApp] Event ${eventName} (${template}) sent to ${mobile}`);
        return response;
    } catch (err) {
        console.error(
            `[WhatsApp] Failed to send event ${eventName}:`,
            err.response?.data || err.message
        );
        return null;
    }
};

export const sendRegistrationWhatsApp = async ({ mobileNumber, customerName = "" }) => {
    return sendEventWhatsAppTemplate({
        mobileNumber,
        eventName: WHATSAPP_EVENTS.USER_REGISTRATION,
        values: [
            customerName || "",
            WHATSAPP_STATIC_CONFIG.BRAND_NAME,
            WHATSAPP_STATIC_CONFIG.WEBSITE_LINK,
        ],
    });
};

export const sendOrderConfirmedWhatsApp = async ({
    customerName = "",
    orderId = "",
    serviceType = "",
    serviceName = "",
    mobileNumber,
    sankalpamNames = "",
    currency = "₹",
    amount = "",
}) => {
    const serviceLabel = String(serviceType || "").trim();
    const normalizedServiceName = String(serviceName || "").replace(/tharpanam/gi, "Tarpanam");
    return sendEventWhatsAppTemplate({
        mobileNumber,
        eventName: WHATSAPP_EVENTS.ORDER_CONFIRM,
        values: [
            customerName || "",
            orderId,
            serviceLabel,
            normalizedServiceName,
            "Name(s) for Sankalpam",
            sankalpamNames || customerName || "",
            currency,
            String(amount),
            WHATSAPP_STATIC_CONFIG.ORDER_LINK_BASE,
        ],
    });
};

export const sendOrderScheduledWhatsApp = async ({
    mobileNumber,
    customerName = "",
    orderId = "",
    serviceType = "",
    serviceName = "",
    pujaDate = "",
    pujaTime = "",
    location = "",
    rawScheduledDate = null,
}) => {

    const serviceLower = String(serviceType || "").trim().toLowerCase();
    const serviceLabel = String(serviceType || "").trim();
    const normalizedServiceName = String(serviceName || "").replace(/tharpanam/gi, "Tarpanam");
    const cutoffDate = formatCutoffDate(rawScheduledDate || pujaDate);
    return sendEventWhatsAppTemplate({
        mobileNumber,
        eventName: WHATSAPP_EVENTS.ORDER_SCHEDULE,
        // eventName: "event_scheduled",
        values: [
            customerName || "",
            serviceLower,
            orderId,
            serviceLabel,
            normalizedServiceName,
            pujaDate,
            pujaTime,
            location,
            cutoffDate,
            WHATSAPP_STATIC_CONFIG.SUPPORT_CONTACT,
        ],
    });
};

export const sendVideoDeliveredWhatsApp = async ({
    mobileNumber,
    customerName = "",
    orderId = "",
    serviceName = "",
    pujaDate = "",
    sankalpamNames = "your",
    videoLink = "",
}) => {

    const normalizedServiceName = String(serviceName || "").replace(/tharpanam/gi, "Tarpanam");
    return sendEventWhatsAppTemplate({
        mobileNumber,
        eventName: WHATSAPP_EVENTS.ORDER_COMPLETE,
        // eventName: "order_complete",
        values: [
            customerName || "",
            normalizedServiceName,
            pujaDate,
            sankalpamNames || "your",
            videoLink,
            orderId,
            WHATSAPP_STATIC_CONFIG.ORDER_LINK_BASE,
        ],
    });
};
