const express = require("express");
const { body, validationResult, query } = require("express-validator");
const Order = require("../models/Order");
const Animal = require("../models/Animal");
const { protect, authorize } = require("../middleware/auth");

const router = express.Router();

// @desc    Get all orders (Admin only)
// @route   GET /api/orders
// @access  Private/Admin
router.get(
  "/",
  protect,
  authorize("admin"),
  [
    query("page").optional().isInt({ min: 1 }).toInt(),
    query("limit").optional().isInt({ min: 1, max: 100 }).toInt(),
    query("status")
      .optional()
      .isIn([
        "pending",
        "confirmed",
        "processing",
        "shipped",
        "delivered",
        "cancelled",
        "refunded",
      ]),
    query("startDate").optional().isISO8601(),
    query("endDate").optional().isISO8601(),
  ],
  async (req, res) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return res.status(400).json({
          success: false,
          message: "Validation failed",
          errors: errors.array(),
        });
      }

      const page = req.query.page || 1;
      const limit = req.query.limit || 20;
      const skip = (page - 1) * limit;

      // Build filter object
      const filters = {};
      if (req.query.status) filters.status = req.query.status;
      if (req.query.startDate || req.query.endDate) {
        filters.createdAt = {};
        if (req.query.startDate)
          filters.createdAt.$gte = new Date(req.query.startDate);
        if (req.query.endDate)
          filters.createdAt.$lte = new Date(req.query.endDate);
      }

      const orders = await Order.find(filters)
        .populate("user", "name username email phone")
        .populate("items.animal", "name breed images primaryImage")
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit);

      const total = await Order.countDocuments(filters);

      res.json({
        success: true,
        data: {
          orders,
          pagination: {
            page,
            limit,
            total,
            pages: Math.ceil(total / limit),
          },
        },
      });
    } catch (error) {
      console.error("Get orders error:", error);
      res.status(500).json({
        success: false,
        message: "Server error",
      });
    }
  }
);

// @desc    Get user's orders
// @route   GET /api/orders/my-orders
// @access  Private
router.get(
  "/my-orders",
  protect,
  [
    query("page").optional().isInt({ min: 1 }).toInt(),
    query("limit").optional().isInt({ min: 1, max: 50 }).toInt(),
    query("status")
      .optional()
      .isIn([
        "pending",
        "confirmed",
        "processing",
        "shipped",
        "delivered",
        "cancelled",
        "refunded",
      ]),
  ],
  async (req, res) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return res.status(400).json({
          success: false,
          message: "Validation failed",
          errors: errors.array(),
        });
      }

      const page = req.query.page || 1;
      const limit = req.query.limit || 10;
      const skip = (page - 1) * limit;

      const filters = { user: req.user._id };
      if (req.query.status) filters.status = req.query.status;

      const orders = await Order.find(filters)
        .populate("items.animal", "name breed images primaryImage category")
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit);

      const total = await Order.countDocuments(filters);

      res.json({
        success: true,
        data: {
          orders,
          pagination: {
            page,
            limit,
            total,
            pages: Math.ceil(total / limit),
          },
        },
      });
    } catch (error) {
      console.error("Get user orders error:", error);
      res.status(500).json({
        success: false,
        message: "Server error",
      });
    }
  }
);

// @desc    Get single order
// @route   GET /api/orders/:id
// @access  Private (Owner or Admin)
router.get("/:id", protect, async (req, res) => {
  try {
    const order = await Order.findById(req.params.id)
      .populate("user", "name username email phone location")
      .populate(
        "items.animal",
        "name breed images primaryImage category seller"
      );

    if (!order) {
      return res.status(404).json({
        success: false,
        message: "Order not found",
      });
    }

    // Check ownership or admin access
    if (
      order.user._id.toString() !== req.user._id.toString() &&
      req.user.role !== "admin"
    ) {
      return res.status(403).json({
        success: false,
        message: "Not authorized to view this order",
      });
    }

    res.json({
      success: true,
      data: { order },
    });
  } catch (error) {
    console.error("Get order error:", error);
    if (error.name === "CastError") {
      return res.status(400).json({
        success: false,
        message: "Invalid order ID",
      });
    }
    res.status(500).json({
      success: false,
      message: "Server error",
    });
  }
});

// @desc    Create new order
// @route   POST /api/orders
// @access  Private
router.post(
  "/",
  [
    protect,
    body("items")
      .isArray({ min: 1 })
      .withMessage("At least one item is required"),
    body("items.*.animal")
      .isMongoId()
      .withMessage("Valid animal ID is required"),
    body("items.*.quantity")
      .isInt({ min: 1 })
      .withMessage("Quantity must be at least 1"),
    body("shippingAddress.name")
      .trim()
      .notEmpty()
      .withMessage("Shipping name is required"),
    body("shippingAddress.phone")
      .matches(/^[0-9+\-\s()]+$/)
      .withMessage("Valid phone number is required"),
    body("shippingAddress.address")
      .trim()
      .notEmpty()
      .withMessage("Shipping address is required"),
    body("shippingAddress.city")
      .trim()
      .notEmpty()
      .withMessage("City is required"),
    body("shippingAddress.state")
      .trim()
      .notEmpty()
      .withMessage("State is required"),
    body("paymentMethod")
      .isIn(["cash_on_delivery", "card", "upi", "bank_transfer"])
      .withMessage("Invalid payment method"),
    body("deliveryMethod")
      .isIn(["pickup", "delivery"])
      .withMessage("Invalid delivery method"),
  ],
  async (req, res) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return res.status(400).json({
          success: false,
          message: "Validation failed",
          errors: errors.array(),
        });
      }

      const { items, shippingAddress, paymentMethod, deliveryMethod, notes } =
        req.body;

      // Validate and calculate order items
      let totalAmount = 0;
      const orderItems = [];

      for (const item of items) {
        const animal = await Animal.findById(item.animal);

        if (!animal) {
          return res.status(400).json({
            success: false,
            message: `Animal with ID ${item.animal} not found`,
          });
        }

        if (!animal.isAvailable) {
          return res.status(400).json({
            success: false,
            message: `Animal ${animal.name} is no longer available`,
          });
        }

        // Check if user is trying to buy their own animal
        if (animal.seller.toString() === req.user._id.toString()) {
          return res.status(400).json({
            success: false,
            message: "You cannot purchase your own animals",
          });
        }

        const subtotal = animal.price * item.quantity;
        totalAmount += subtotal;

        orderItems.push({
          animal: animal._id,
          name: animal.name,
          breed: animal.breed,
          price: animal.price,
          quantity: item.quantity,
          subtotal,
        });
      }

      // Create order
      const order = await Order.create({
        user: req.user._id,
        items: orderItems,
        totalAmount,
        shippingAddress,
        paymentMethod,
        deliveryMethod,
        notes,
      });

      // Populate order details
      await order.populate([
        { path: "user", select: "name username email phone" },
        { path: "items.animal", select: "name breed images primaryImage" },
      ]);

      // Mark animals as unavailable
      for (const item of orderItems) {
        await Animal.findByIdAndUpdate(item.animal, { isAvailable: false });
      }

      // Emit socket event for real-time updates
      const io = require("../server").io;
      io.to("admin").emit("orderUpdate", {
        type: "new",
        order: {
          _id: order._id,
          orderId: order.orderId,
          totalAmount: order.totalAmount,
          status: order.status,
          createdAt: order.createdAt,
        },
      });

      io.to(req.user._id.toString()).emit("orderStatus", {
        orderId: order._id,
        status: "confirmed",
        message: "Your order has been placed successfully!",
      });

      res.status(201).json({
        success: true,
        message: "Order placed successfully",
        data: { order },
      });
    } catch (error) {
      console.error("Create order error:", error);
      res.status(500).json({
        success: false,
        message: "Server error",
      });
    }
  }
);

// @desc    Update order status
// @route   PUT /api/orders/:id/status
// @access  Private/Admin
router.put(
  "/:id/status",
  [
    protect,
    authorize("admin"),
    body("status")
      .isIn([
        "pending",
        "confirmed",
        "processing",
        "shipped",
        "delivered",
        "cancelled",
      ])
      .withMessage("Invalid status"),
    body("notes")
      .optional()
      .trim()
      .isLength({ max: 500 })
      .withMessage("Notes cannot exceed 500 characters"),
  ],
  async (req, res) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return res.status(400).json({
          success: false,
          message: "Validation failed",
          errors: errors.array(),
        });
      }

      const order = await Order.findById(req.params.id);

      if (!order) {
        return res.status(404).json({
          success: false,
          message: "Order not found",
        });
      }

      // Update order status
      await order.updateStatus(req.body.status, req.body);

      // Populate updated order
      await order.populate([
        { path: "user", select: "name username email phone" },
        { path: "items.animal", select: "name breed images primaryImage" },
      ]);

      // Emit socket event
      const io = require("../server").io;
      io.to(order.user._id.toString()).emit("orderStatus", {
        orderId: order._id,
        status: order.status,
        message: `Order status updated to ${order.status}`,
      });

      res.json({
        success: true,
        message: "Order status updated successfully",
        data: { order },
      });
    } catch (error) {
      console.error("Update order status error:", error);
      res.status(500).json({
        success: false,
        message: "Server error",
      });
    }
  }
);

// @desc    Cancel order
// @route   PUT /api/orders/:id/cancel
// @access  Private (Owner only)
router.put(
  "/:id/cancel",
  [
    protect,
    body("reason")
      .optional()
      .trim()
      .isLength({ max: 500 })
      .withMessage("Reason cannot exceed 500 characters"),
  ],
  async (req, res) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return res.status(400).json({
          success: false,
          message: "Validation failed",
          errors: errors.array(),
        });
      }

      const order = await Order.findById(req.params.id);

      if (!order) {
        return res.status(404).json({
          success: false,
          message: "Order not found",
        });
      }

      // Check ownership
      if (order.user.toString() !== req.user._id.toString()) {
        return res.status(403).json({
          success: false,
          message: "Not authorized to cancel this order",
        });
      }

      // Check if order can be cancelled
      if (!["pending", "confirmed"].includes(order.status)) {
        return res.status(400).json({
          success: false,
          message: "Order cannot be cancelled at this stage",
        });
      }

      // Cancel order and process refund
      await order.updateStatus("cancelled", { reason: req.body.reason });

      // Make animals available again
      for (const item of order.items) {
        await Animal.findByIdAndUpdate(item.animal, { isAvailable: true });
      }

      // Populate updated order
      await order.populate([
        { path: "user", select: "name username email phone" },
        { path: "items.animal", select: "name breed images primaryImage" },
      ]);

      res.json({
        success: true,
        message: "Order cancelled successfully",
        data: { order },
      });
    } catch (error) {
      console.error("Cancel order error:", error);
      res.status(500).json({
        success: false,
        message: "Server error",
      });
    }
  }
);

// @desc    Process refund (Admin only)
// @route   PUT /api/orders/:id/refund
// @access  Private/Admin
router.put(
  "/:id/refund",
  [
    protect,
    authorize("admin"),
    body("reason")
      .optional()
      .trim()
      .isLength({ max: 500 })
      .withMessage("Reason cannot exceed 500 characters"),
  ],
  async (req, res) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return res.status(400).json({
          success: false,
          message: "Validation failed",
          errors: errors.array(),
        });
      }

      const order = await Order.findById(req.params.id);

      if (!order) {
        return res.status(404).json({
          success: false,
          message: "Order not found",
        });
      }

      if (order.status !== "cancelled") {
        return res.status(400).json({
          success: false,
          message: "Only cancelled orders can be refunded",
        });
      }

      await order.processRefund(req.body.reason);

      res.json({
        success: true,
        message: "Refund processed successfully",
        data: {
          order,
          refundAmount: order.refundAmount,
        },
      });
    } catch (error) {
      console.error("Process refund error:", error);
      res.status(500).json({
        success: false,
        message: "Server error",
      });
    }
  }
);

module.exports = router;
