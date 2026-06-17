const express = require("express");
const Order = require("../models/Order");
const Animal = require("../models/Animal");
const User = require("../models/User");
const { protect, authorize } = require("../middleware/auth");

const router = express.Router();

// @desc    Get dashboard analytics (Admin only)
// @route   GET /api/analytics/dashboard
// @access  Private/Admin
router.get("/dashboard", protect, authorize("admin"), async (req, res) => {
  try {
    // Get total revenue from completed orders
    const totalRevenueResult = await Order.aggregate([
      { $match: { status: "completed" } },
      { $group: { _id: null, total: { $sum: "$amount" } } },
    ]);

    const totalRevenue =
      totalRevenueResult.length > 0 ? totalRevenueResult[0].total : 0;

    // Get monthly sales report (last 12 months)
    const monthlySales = await Order.aggregate([
      {
        $match: {
          status: "completed",
          createdAt: { $gte: new Date(Date.now() - 365 * 24 * 60 * 60 * 1000) },
        },
      },
      {
        $group: {
          _id: {
            year: { $year: "$createdAt" },
            month: { $month: "$createdAt" },
          },
          revenue: { $sum: "$amount" },
          orders: { $sum: 1 },
        },
      },
      {
        $sort: { "_id.year": 1, "_id.month": 1 },
      },
    ]);

    // Get top 5 customers by total spending
    const topCustomers = await Order.aggregate([
      { $match: { status: "completed" } },
      {
        $group: {
          _id: "$userId",
          totalSpent: { $sum: "$amount" },
          orderCount: { $sum: 1 },
        },
      },
      {
        $lookup: {
          from: "users",
          localField: "_id",
          foreignField: "_id",
          as: "user",
        },
      },
      { $unwind: "$user" },
      {
        $project: {
          _id: 1,
          name: "$user.name",
          email: "$user.email",
          totalSpent: 1,
          orderCount: 1,
        },
      },
      { $sort: { totalSpent: -1 } },
      { $limit: 5 },
    ]);

    // Get order statistics
    const orderStats = await Order.aggregate([
      {
        $group: {
          _id: "$status",
          count: { $sum: 1 },
        },
      },
    ]);

    // Get animal statistics
    const totalAnimals = await Animal.countDocuments();
    const availableAnimals = await Animal.countDocuments({ isAvailable: true });
    const soldAnimals = await Animal.countDocuments({ isAvailable: false });

    // Get user statistics
    const totalUsers = await User.countDocuments();
    const verifiedUsers = await User.countDocuments({ verified: true });
    const activeUsers = await User.countDocuments({ isActive: true });

    res.json({
      success: true,
      data: {
        revenue: {
          total: totalRevenue,
        },
        sales: {
          monthly: monthlySales,
        },
        customers: {
          top: topCustomers,
        },
        orders: {
          stats: orderStats,
        },
        animals: {
          total: totalAnimals,
          available: availableAnimals,
          sold: soldAnimals,
        },
        users: {
          total: totalUsers,
          verified: verifiedUsers,
          active: activeUsers,
        },
      },
    });
  } catch (error) {
    console.error("Dashboard analytics error:", error);
    res.status(500).json({
      success: false,
      message: "Server error",
    });
  }
});

// @desc    Get revenue analytics
// @route   GET /api/analytics/revenue
// @access  Private/Admin
router.get("/revenue", protect, authorize("admin"), async (req, res) => {
  try {
    const { period = "monthly", startDate, endDate } = req.query;

    let matchCondition = { status: "completed" };

    if (startDate && endDate) {
      matchCondition.createdAt = {
        $gte: new Date(startDate),
        $lte: new Date(endDate),
      };
    }

    let groupBy;
    switch (period) {
      case "daily":
        groupBy = {
          year: { $year: "$createdAt" },
          month: { $month: "$createdAt" },
          day: { $dayOfMonth: "$createdAt" },
        };
        break;
      case "weekly":
        groupBy = {
          year: { $year: "$createdAt" },
          week: { $week: "$createdAt" },
        };
        break;
      case "yearly":
        groupBy = {
          year: { $year: "$createdAt" },
        };
        break;
      default: // monthly
        groupBy = {
          year: { $year: "$createdAt" },
          month: { $month: "$createdAt" },
        };
    }

    const revenueData = await Order.aggregate([
      { $match: matchCondition },
      {
        $group: {
          _id: groupBy,
          revenue: { $sum: "$amount" },
          orders: { $sum: 1 },
          averageOrderValue: { $avg: "$amount" },
        },
      },
      { $sort: { "_id.year": 1, "_id.month": 1, "_id.day": 1 } },
    ]);

    res.json({
      success: true,
      data: {
        period,
        data: revenueData,
      },
    });
  } catch (error) {
    console.error("Revenue analytics error:", error);
    res.status(500).json({
      success: false,
      message: "Server error",
    });
  }
});

// @desc    Get user analytics
// @route   GET /api/analytics/users
// @access  Private/Admin
router.get("/users", protect, authorize("admin"), async (req, res) => {
  try {
    // User registration trends
    const userTrends = await User.aggregate([
      {
        $group: {
          _id: {
            year: { $year: "$createdAt" },
            month: { $month: "$createdAt" },
          },
          count: { $sum: 1 },
        },
      },
      { $sort: { "_id.year": 1, "_id.month": 1 } },
    ]);

    // User activity stats
    const userActivity = await User.aggregate([
      {
        $group: {
          _id: "$role",
          count: { $sum: 1 },
          verified: {
            $sum: { $cond: ["$verified", 1, 0] },
          },
          active: {
            $sum: { $cond: ["$isActive", 1, 0] },
          },
        },
      },
    ]);

    res.json({
      success: true,
      data: {
        trends: userTrends,
        activity: userActivity,
      },
    });
  } catch (error) {
    console.error("User analytics error:", error);
    res.status(500).json({
      success: false,
      message: "Server error",
    });
  }
});

// @desc    Get animal analytics
// @route   GET /api/analytics/animals
// @access  Private/Admin
router.get("/animals", protect, authorize("admin"), async (req, res) => {
  try {
    // Animal category distribution
    const categoryStats = await Animal.aggregate([
      {
        $group: {
          _id: "$category",
          count: { $sum: 1 },
          available: {
            $sum: { $cond: ["$isAvailable", 1, 0] },
          },
          averagePrice: { $avg: "$price" },
        },
      },
      { $sort: { count: -1 } },
    ]);

    // Price range distribution
    const priceRanges = await Animal.aggregate([
      {
        $bucket: {
          groupBy: "$price",
          boundaries: [0, 1000, 5000, 10000, 25000, 50000, 100000],
          default: "100000+",
          output: {
            count: { $sum: 1 },
            averagePrice: { $avg: "$price" },
          },
        },
      },
    ]);

    res.json({
      success: true,
      data: {
        categories: categoryStats,
        priceRanges: priceRanges,
      },
    });
  } catch (error) {
    console.error("Animal analytics error:", error);
    res.status(500).json({
      success: false,
      message: "Server error",
    });
  }
});

module.exports = router;
