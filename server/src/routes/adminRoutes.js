import {
  getAdminFeedbacks,
  deleteAdminFeedback
} from "../controllers/feedback.controller.js";
import {
  getAdminPreOrders,
  deleteAdminPreOrder,
  bulkDeleteAdminPreOrders
} from "../controllers/preOrder.controller.js";
import Admin from "../models/Admin.js";
import express from "express";
import {
  getAdminStats,
  adminLogin,
  adminLogout,
  getAdminOrders,
  getAdminOrderById,
  getAdminPayments,
  updateAdminOrder,
  deleteAdminOrder,
  bulkScheduleOrders,
  bulkUpdateOrdersStatus,
  createManualOrder,
  getAdminUsers,
  createAdminUser,
  updateAdminUser,
  deleteAdminUser,
  listAdmins,
  createAdminAccount,
  updateAdminAccount,
  deleteAdminAccount,
  bulkSoftDeleteUsers,
  restoreAdminUser,
  bulkRestoreUsers,
  permanentDeleteAdminUser,
  bulkPermanentDeleteUsers,
  getAdminUserById,
} from "../controllers/adminController.js";
import {
  getAdminCustomerQueries,
  updateAdminCustomerQuery,
  deleteAdminCustomerQuery,
  bulkDeleteAdminCustomerQueries
} from "../controllers/customerQuery.controller.js";
import {
  getDispatchDevotees,
  exportDispatchExcel,
} from "../controllers/serviceDispatch.controller.js";
import {
  getRecipients,
  addRecipient,
  updateRecipient,
  deleteRecipient,
  triggerTestMail,
  resendOrderEmail,
} from "../controllers/notification.controller.js";
import { requireAuth, requireAdmin, requireSuperAdmin } from "../middlewares/auth.js";
import { loginLimiter } from "../middlewares/rateLimiters.js";

const router = express.Router();

router.post("/login", loginLimiter, adminLogin);
router.post("/logout", adminLogout);

router.use(requireAuth, requireAdmin);
router.get("/stats", getAdminStats);
router.get("/orders", getAdminOrders);
router.post("/orders/manual", createManualOrder);
router.get("/orders/:id", getAdminOrderById);
router.post("/orders/bulk-schedule", bulkScheduleOrders);
router.post("/orders/bulk-status", bulkUpdateOrdersStatus);
router.put("/orders/:id", updateAdminOrder);
router.delete("/orders/:id", deleteAdminOrder);
router.post("/orders/:orderId/resend-email", resendOrderEmail);
router.get("/payments", getAdminPayments);

// Email Notification Settings & Multi-Recipients
router.get("/notifications/recipients", getRecipients);
router.post("/notifications/recipients", addRecipient);
router.put("/notifications/recipients/:id", updateRecipient);
router.delete("/notifications/recipients/:id", deleteRecipient);
router.post("/notifications/test-mail", triggerTestMail);

// Devotee Feedbacks & Ratings
router.get("/feedbacks", getAdminFeedbacks);
router.delete("/feedbacks/:id", deleteAdminFeedback);

// Pre-Orders / Incomplete Booking Leads
router.get("/pre-orders", getAdminPreOrders);
router.post("/pre-orders/bulk-delete", bulkDeleteAdminPreOrders);
router.delete("/pre-orders/:id", deleteAdminPreOrder);

// Customer Queries / Help Requests
router.get("/customer-queries", getAdminCustomerQueries);
router.put("/customer-queries/:id", updateAdminCustomerQuery);
router.delete("/customer-queries/:id", deleteAdminCustomerQuery);
router.post("/customer-queries/bulk-delete", bulkDeleteAdminCustomerQueries);

// Service Team Dispatch & Priest Excel Export
router.get("/service-dispatch", getDispatchDevotees);
router.get("/service-dispatch/export", exportDispatchExcel);

// User routes & bulk/trash operations
router.get("/users", getAdminUsers);
router.post("/users", createAdminUser);
router.get("/users/:id", getAdminUserById);
router.post("/users/bulk-delete", bulkSoftDeleteUsers);
router.post("/users/bulk-restore", bulkRestoreUsers);
router.post("/users/bulk-permanent-delete", bulkPermanentDeleteUsers);
router.put("/users/:id/restore", restoreAdminUser);
router.delete("/users/:id/permanent", permanentDeleteAdminUser);
router.put("/users/:id", updateAdminUser);
router.delete("/users/:id", deleteAdminUser);

// Current admin profile & RBAC claims
router.get("/me", async (req, res) => {
  try {
    const admin = req.user?.id
      ? await Admin.findById(req.user.id).select("name email adminRole permissions").lean()
      : null;
    return res.status(200).json({
      success: true,
      data: {
        id: req.user?.id,
        role: req.user?.role,
        name: admin?.name || "",
        email: admin?.email || "",
        adminRole: admin?.adminRole || req.user?.adminRole || "super_admin",
        permissions: Array.isArray(admin?.permissions)
          ? admin.permissions
          : Array.isArray(req.user?.permissions)
            ? req.user.permissions
            : [],
      },
    });
  } catch (err) {
    console.error("Error in GET /api/admin/me:", err);
    return res.status(500).json({ success: false, message: "Failed to load admin profile" });
  }
});

// Multi-Admin RBAC Management (Super Admin only)
router.get("/admins", requireSuperAdmin, listAdmins);
router.post("/admins", requireSuperAdmin, createAdminAccount);
router.put("/admins/:id", requireSuperAdmin, updateAdminAccount);
router.delete("/admins/:id", requireSuperAdmin, deleteAdminAccount);

export default router;
