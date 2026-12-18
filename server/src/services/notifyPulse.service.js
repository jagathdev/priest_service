import User from "../models/user.js";

/**
 * Sends completed/paid order details to NotifyPulse API.
 * Non-blocking: logs errors without failing the main order flow.
 */
export async function sendOrderToNotifyPulse(order, customer = null) {
  if (!order) return;
  try {
    if (!customer && order.customer) {
      customer = await User.findById(order.customer)
        .select("name email mobileNumber addresses")
        .lean();
    }
    const participantNames = (order.participants || [])
      .map((p) => p?.name)
      .filter(Boolean)
      .join(", ");

    const customerId = (order.customer?._id || order.customer?.id || "").toString();

    const orderId = (order.orderNumber || order._id?.toString() || "").toString();

    const orderDateIso = order.bookingDate
      ? new Date(order.bookingDate).toISOString()
      : order.createdAt
        ? new Date(order.createdAt).toISOString()
        : new Date().toISOString();

    const scheduledDateIso = order.scheduledDate
      ? new Date(order.scheduledDate).toISOString()
      : orderDateIso;

    const payload = {
      customer_name: order.customerName || customer?.name || "",
      customer_id: customerId,
      mobile_no: order.mobileNumber || customer?.mobileNumber || "",
      email: customer?.email || "",
      order_id: orderId,
      orderd_date: orderDateIso,
      scheduled_date: scheduledDateIso,
      service_type: (order.serviceType || "").toLowerCase(),
      service_name: order.itemName || order.pooja || "",
      Payment_method:
        order.paymentDetails?.paymentMethod ||
        (order.isManual ? "Manual" : "Razorpay"),
      transactionid: order.paymentDetails?.transactionId || "",
      utm_source: order.utmSource || "",
      utm_campaign: order.utmCampaign || "",
      utm_medium: order.utmMedium || "",
      refferal_source: order.referrer || "",
      promo: order.promoCode || order.promo || "",
      participants: `[${participantNames}]`,
      addresses: customer?.addresses || [],
      user_location:
        order.deliveryAddress?.city ||
        customer?.addresses?.find((a) => a.isDefault)?.city ||
        customer?.addresses?.[0]?.city ||
        "",
    };
    // console.log("PAYLOAD", payload)
    const res = await fetch("https://notifypulse.astroved.com/api/orders", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });

    if (res.status === 409) {
      console.log(
        `[NotifyPulse] Order ${payload.order_id} already synced (409).`
      );
    } else if (!res.ok) {
      const errText = await res.text().catch(() => "");
      console.error(
        `[NotifyPulse] Failed (${res.status}):`,
        errText || res.statusText
      );
    } else {
      // console.log(
      //   `[NotifyPulse] Order ${payload.order_id} sent successfully.`
      // );
    }
  } catch (err) {
    console.error("[NotifyPulse] Error sending order:", err.message);
  }
}
