const mongoose = require("mongoose");

const orderItemSchema = new mongoose.Schema(
  {
    animal: {
      type: mongoose.Schema.ObjectId,
      ref: "Animal",
      required: true,
    },
    name: String,
    breed: String,
    price: {
      type: Number,
      required: true,
    },
    quantity: {
      type: Number,
      default: 1,
    },
    subtotal: {
      type: Number,
      required: true,
    },
  },
  { _id: false }
);

const orderSchema = new mongoose.Schema(
  {
    orderId: {
      type: String,
      required: true,
      unique: true,
    },
    user: {
      type: mongoose.Schema.ObjectId,
      ref: "User",
      required: [true, "Please add user"],
    },
    items: [orderItemSchema],
    totalAmount: {
      type: Number,
      required: [true, "Please add total amount"],
      min: [0, "Total amount cannot be negative"],
    },
    status: {
      type: String,
      enum: [
        "pending",
        "confirmed",
        "processing",
        "shipped",
        "delivered",
        "cancelled",
        "refunded",
      ],
      default: "pending",
    },
    paymentMethod: {
      type: String,
      enum: ["cash_on_delivery", "card", "upi", "bank_transfer"],
      default: "cash_on_delivery",
    },
    paymentStatus: {
      type: String,
      enum: ["pending", "paid", "failed", "refunded"],
      default: "pending",
    },
    shippingAddress: {
      name: String,
      phone: String,
      address: String,
      city: String,
      state: String,
      pincode: String,
      coordinates: {
        type: [Number], // [longitude, latitude]
        index: "2dsphere",
      },
    },
    deliveryMethod: {
      type: String,
      enum: ["pickup", "delivery"],
      default: "pickup",
    },
    deliveryDate: {
      type: Date,
      default: null,
    },
    notes: {
      type: String,
      maxlength: [500, "Notes cannot be more than 500 characters"],
    },
    trackingNumber: String,
    estimatedDelivery: Date,
    actualDelivery: Date,
    cancelledAt: Date,
    cancelReason: String,
    refundAmount: {
      type: Number,
      default: 0,
    },
    refundReason: String,
    refundedAt: Date,
  },
  {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  }
);

// Indexes for better query performance
orderSchema.index({ user: 1, createdAt: -1 });
orderSchema.index({ status: 1 });
orderSchema.index({ orderId: 1 });
orderSchema.index({ createdAt: -1 });
orderSchema.index({ "shippingAddress.city": 1 });

// Virtual for formatted total
orderSchema.virtual("formattedTotal").get(function () {
  return `₹${this.totalAmount.toLocaleString("en-IN")}`;
});

// Virtual for order age in days
orderSchema.virtual("orderAge").get(function () {
  const diffTime = Math.abs(new Date() - this.createdAt);
  return Math.ceil(diffTime / (1000 * 60 * 60 * 24));
});

// Virtual for delivery status
orderSchema.virtual("deliveryStatus").get(function () {
  if (this.status === "delivered") return "Delivered";
  if (this.status === "shipped") return "Out for delivery";
  if (this.status === "processing") return "Processing";
  if (this.status === "confirmed") return "Confirmed";
  if (this.status === "cancelled") return "Cancelled";
  return "Pending";
});

// Pre-save middleware to generate orderId
orderSchema.pre("save", function (next) {
  if (this.isNew && !this.orderId) {
    this.orderId =
      "ORD_" +
      Date.now() +
      Math.random().toString(36).substr(2, 5).toUpperCase();
  }

  // Calculate subtotal for each item
  if (this.items && this.items.length > 0) {
    this.items.forEach((item) => {
      item.subtotal = item.price * item.quantity;
    });
  }

  next();
});

// Instance method to update status
orderSchema.methods.updateStatus = function (newStatus, additionalData = {}) {
  this.status = newStatus;

  if (newStatus === "cancelled") {
    this.cancelledAt = new Date();
  } else if (newStatus === "delivered") {
    this.actualDelivery = new Date();
  } else if (newStatus === "shipped") {
    this.estimatedDelivery = additionalData.estimatedDelivery || null;
  }

  // Update payment status based on order status
  if (newStatus === "delivered" && this.paymentMethod === "cash_on_delivery") {
    this.paymentStatus = "paid";
  }

  return this.save();
};

// Instance method to calculate refund
orderSchema.methods.calculateRefund = function () {
  if (this.status !== "cancelled") return 0;

  // Simple refund calculation - can be made more complex based on business rules
  const orderAge = this.orderAge;

  if (orderAge <= 1) return this.totalAmount; // Full refund within 1 day
  if (orderAge <= 3) return this.totalAmount * 0.8; // 80% refund within 3 days
  if (orderAge <= 7) return this.totalAmount * 0.5; // 50% refund within 7 days

  return 0; // No refund after 7 days
};

// Instance method to process refund
orderSchema.methods.processRefund = function (reason = "") {
  if (this.status !== "cancelled") {
    throw new Error("Can only process refund for cancelled orders");
  }

  this.refundAmount = this.calculateRefund();
  this.refundReason = reason;
  this.refundedAt = new Date();
  this.paymentStatus = "refunded";

  return this.save();
};

// Static method to get orders by status
orderSchema.statics.getByStatus = function (status) {
  return this.find({ status }).sort({ createdAt: -1 });
};

// Static method to get user's orders
orderSchema.statics.getUserOrders = function (userId, status = null) {
  const query = { user: userId };
  if (status) query.status = status;
  return this.find(query).sort({ createdAt: -1 });
};

// Static method to get monthly revenue
orderSchema.statics.getMonthlyRevenue = function (year = null, month = null) {
  const matchConditions = { status: { $in: ["delivered", "shipped"] } };

  if (year && month) {
    const startDate = new Date(year, month - 1, 1);
    const endDate = new Date(year, month, 1);
    matchConditions.createdAt = { $gte: startDate, $lt: endDate };
  } else if (year) {
    const startDate = new Date(year, 0, 1);
    const endDate = new Date(year + 1, 0, 1);
    matchConditions.createdAt = { $gte: startDate, $lt: endDate };
  }

  return this.aggregate([
    { $match: matchConditions },
    {
      $group: {
        _id: {
          year: { $year: "$createdAt" },
          month: { $month: "$createdAt" },
        },
        revenue: { $sum: "$totalAmount" },
        orders: { $sum: 1 },
      },
    },
    { $sort: { "_id.year": -1, "_id.month": -1 } },
  ]);
};

module.exports = mongoose.model("Order", orderSchema);
