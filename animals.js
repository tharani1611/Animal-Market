const express = require("express");
const { body, validationResult, query } = require("express-validator");
const Animal = require("../models/Animal");
const { protect, optionalAuth } = require("../middleware/auth");

const router = express.Router();

// @desc    Get all animals with filtering and pagination
// @route   GET /api/animals
// @access  Public
router.get(
  "/",
  [
    query("page").optional().isInt({ min: 1 }).toInt(),
    query("limit").optional().isInt({ min: 1, max: 100 }).toInt(),
    query("category")
      .optional()
      .isIn([
        "dogs",
        "cats",
        "birds",
        "fish",
        "small-pets",
        "reptiles",
        "farm-animals",
        "other",
      ]),
    query("minPrice").optional().isFloat({ min: 0 }).toFloat(),
    query("maxPrice").optional().isFloat({ min: 0 }).toFloat(),
    query("location").optional().trim(),
    query("gender").optional().isIn(["Male", "Female"]),
    query("sortBy")
      .optional()
      .isIn(["newest", "oldest", "price-low", "price-high", "popular"]),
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
      const limit = req.query.limit || 12;
      const skip = (page - 1) * limit;

      // Build filter object
      const filters = {
        isAvailable: true,
      };

      if (req.query.category) filters.category = req.query.category;
      if (
        req.query.minPrice !== undefined ||
        req.query.maxPrice !== undefined
      ) {
        filters.price = {};
        if (req.query.minPrice !== undefined)
          filters.price.$gte = req.query.minPrice;
        if (req.query.maxPrice !== undefined)
          filters.price.$lte = req.query.maxPrice;
      }
      if (req.query.location) {
        filters["location.city"] = {
          $regex: req.query.location,
          $options: "i",
        };
      }
      if (req.query.gender) filters.gender = req.query.gender;

      // Build sort object
      let sort = { createdAt: -1 }; // default: newest first
      switch (req.query.sortBy) {
        case "oldest":
          sort = { createdAt: 1 };
          break;
        case "price-low":
          sort = { price: 1 };
          break;
        case "price-high":
          sort = { price: -1 };
          break;
        case "popular":
          sort = { views: -1, createdAt: -1 };
          break;
      }

      // Execute query
      const animals = await Animal.find(filters)
        .populate("seller", "name username profileImage rating verified")
        .sort(sort)
        .skip(skip)
        .limit(limit)
        .lean();

      // Get total count for pagination
      const total = await Animal.countDocuments(filters);

      res.json({
        success: true,
        data: {
          animals,
          pagination: {
            page,
            limit,
            total,
            pages: Math.ceil(total / limit),
            hasNext: page * limit < total,
            hasPrev: page > 1,
          },
        },
      });
    } catch (error) {
      console.error("Get animals error:", error);
      res.status(500).json({
        success: false,
        message: "Server error",
      });
    }
  }
);

// @desc    Search animals
// @route   GET /api/animals/search
// @access  Public
router.get(
  "/search",
  [
    query("q").notEmpty().withMessage("Search query is required"),
    query("category")
      .optional()
      .isIn([
        "dogs",
        "cats",
        "birds",
        "fish",
        "small-pets",
        "reptiles",
        "farm-animals",
        "other",
      ]),
    query("limit").optional().isInt({ min: 1, max: 50 }).toInt(),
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

      const { q: searchTerm, category, limit = 20 } = req.query;

      const filters = {};
      if (category) filters.category = category;

      const animals = await Animal.search(searchTerm, filters)
        .populate("seller", "name username profileImage rating verified")
        .limit(limit)
        .lean();

      res.json({
        success: true,
        data: {
          animals,
          count: animals.length,
        },
      });
    } catch (error) {
      console.error("Search animals error:", error);
      res.status(500).json({
        success: false,
        message: "Server error",
      });
    }
  }
);

// @desc    Get featured animals
// @route   GET /api/animals/featured
// @access  Public
router.get("/featured", async (req, res) => {
  try {
    const animals = await Animal.getFeatured(8)
      .populate("seller", "name username profileImage rating verified")
      .lean();

    res.json({
      success: true,
      data: { animals },
    });
  } catch (error) {
    console.error("Get featured animals error:", error);
    res.status(500).json({
      success: false,
      message: "Server error",
    });
  }
});

// @desc    Get single animal
// @route   GET /api/animals/:id
// @access  Public
router.get("/:id", optionalAuth, async (req, res) => {
  try {
    const animal = await Animal.findById(req.params.id)
      .populate(
        "seller",
        "name username email phone profileImage rating verified totalSales location"
      )
      .populate("favorites", "name username");

    if (!animal) {
      return res.status(404).json({
        success: false,
        message: "Animal not found",
      });
    }

    // Increment views if not viewed by seller
    if (!req.user || req.user._id.toString() !== animal.seller._id.toString()) {
      await animal.incrementViews();
    }

    res.json({
      success: true,
      data: { animal },
    });
  } catch (error) {
    console.error("Get animal error:", error);
    if (error.name === "CastError") {
      return res.status(400).json({
        success: false,
        message: "Invalid animal ID",
      });
    }
    res.status(500).json({
      success: false,
      message: "Server error",
    });
  }
});

// @desc    Create new animal
// @route   POST /api/animals
// @access  Private
router.post(
  "/",
  [
    protect,
    body("name")
      .trim()
      .isLength({ min: 1, max: 100 })
      .withMessage("Name is required and must be less than 100 characters"),
    body("breed")
      .trim()
      .isLength({ min: 1, max: 50 })
      .withMessage("Breed is required"),
    body("category")
      .isIn([
        "dogs",
        "cats",
        "birds",
        "fish",
        "small-pets",
        "reptiles",
        "farm-animals",
        "other",
      ])
      .withMessage("Invalid category"),
    body("age").trim().notEmpty().withMessage("Age is required"),
    body("gender")
      .isIn(["Male", "Female"])
      .withMessage("Gender must be Male or Female"),
    body("price")
      .isFloat({ min: 0 })
      .withMessage("Price must be a positive number"),
    body("description")
      .trim()
      .isLength({ min: 10, max: 1000 })
      .withMessage("Description must be 10-1000 characters"),
    body("images")
      .isArray({ min: 1 })
      .withMessage("At least one image is required"),
    body("location.city").trim().notEmpty().withMessage("City is required"),
    body("location.state").trim().notEmpty().withMessage("State is required"),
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

      // Add seller to request body
      req.body.seller = req.user._id;

      const animal = await Animal.create(req.body);

      await animal.populate(
        "seller",
        "name username profileImage rating verified"
      );

      res.status(201).json({
        success: true,
        message: "Animal listed successfully",
        data: { animal },
      });
    } catch (error) {
      console.error("Create animal error:", error);
      res.status(500).json({
        success: false,
        message: "Server error",
      });
    }
  }
);

// @desc    Update animal
// @route   PUT /api/animals/:id
// @access  Private (Owner only)
router.put(
  "/:id",
  [
    protect,
    body("name")
      .optional()
      .trim()
      .isLength({ min: 1, max: 100 })
      .withMessage("Name must be less than 100 characters"),
    body("breed")
      .optional()
      .trim()
      .isLength({ min: 1, max: 50 })
      .withMessage("Breed is required"),
    body("category")
      .optional()
      .isIn([
        "dogs",
        "cats",
        "birds",
        "fish",
        "small-pets",
        "reptiles",
        "farm-animals",
        "other",
      ])
      .withMessage("Invalid category"),
    body("age").optional().trim().notEmpty().withMessage("Age is required"),
    body("gender")
      .optional()
      .isIn(["Male", "Female"])
      .withMessage("Gender must be Male or Female"),
    body("price")
      .optional()
      .isFloat({ min: 0 })
      .withMessage("Price must be a positive number"),
    body("description")
      .optional()
      .trim()
      .isLength({ min: 10, max: 1000 })
      .withMessage("Description must be 10-1000 characters"),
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

      let animal = await Animal.findById(req.params.id);

      if (!animal) {
        return res.status(404).json({
          success: false,
          message: "Animal not found",
        });
      }

      // Check ownership
      if (animal.seller.toString() !== req.user._id.toString()) {
        return res.status(403).json({
          success: false,
          message: "Not authorized to update this animal",
        });
      }

      animal = await Animal.findByIdAndUpdate(req.params.id, req.body, {
        new: true,
        runValidators: true,
      }).populate("seller", "name username profileImage rating verified");

      res.json({
        success: true,
        message: "Animal updated successfully",
        data: { animal },
      });
    } catch (error) {
      console.error("Update animal error:", error);
      if (error.name === "CastError") {
        return res.status(400).json({
          success: false,
          message: "Invalid animal ID",
        });
      }
      res.status(500).json({
        success: false,
        message: "Server error",
      });
    }
  }
);

// @desc    Delete animal
// @route   DELETE /api/animals/:id
// @access  Private (Owner only)
router.delete("/:id", protect, async (req, res) => {
  try {
    const animal = await Animal.findById(req.params.id);

    if (!animal) {
      return res.status(404).json({
        success: false,
        message: "Animal not found",
      });
    }

    // Check ownership
    if (animal.seller.toString() !== req.user._id.toString()) {
      return res.status(403).json({
        success: false,
        message: "Not authorized to delete this animal",
      });
    }

    await animal.deleteOne();

    res.json({
      success: true,
      message: "Animal deleted successfully",
    });
  } catch (error) {
    console.error("Delete animal error:", error);
    if (error.name === "CastError") {
      return res.status(400).json({
        success: false,
        message: "Invalid animal ID",
      });
    }
    res.status(500).json({
      success: false,
      message: "Server error",
    });
  }
});

// @desc    Toggle favorite
// @route   POST /api/animals/:id/favorite
// @access  Private
router.post("/:id/favorite", protect, async (req, res) => {
  try {
    const animal = await Animal.findById(req.params.id);

    if (!animal) {
      return res.status(404).json({
        success: false,
        message: "Animal not found",
      });
    }

    const isFavorited = animal.favorites.includes(req.user._id);

    if (isFavorited) {
      animal.favorites = animal.favorites.filter(
        (id) => id.toString() !== req.user._id.toString()
      );
    } else {
      animal.favorites.push(req.user._id);
    }

    await animal.save();

    res.json({
      success: true,
      message: isFavorited ? "Removed from favorites" : "Added to favorites",
      data: {
        isFavorited: !isFavorited,
        favoritesCount: animal.favorites.length,
      },
    });
  } catch (error) {
    console.error("Toggle favorite error:", error);
    res.status(500).json({
      success: false,
      message: "Server error",
    });
  }
});

// @desc    Get user's animals
// @route   GET /api/animals/user/:userId
// @access  Public
router.get("/user/:userId", async (req, res) => {
  try {
    const animals = await Animal.find({
      seller: req.params.userId,
      isAvailable: true,
    })
      .populate("seller", "name username profileImage rating verified")
      .sort({ createdAt: -1 });

    res.json({
      success: true,
      data: { animals },
    });
  } catch (error) {
    console.error("Get user animals error:", error);
    res.status(500).json({
      success: false,
      message: "Server error",
    });
  }
});

module.exports = router;
