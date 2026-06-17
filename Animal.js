const mongoose = require("mongoose");

const animalSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, "Please add an animal name"],
      trim: true,
      maxlength: [100, "Name cannot be more than 100 characters"],
    },
    breed: {
      type: String,
      required: [true, "Please add breed"],
      trim: true,
      maxlength: [50, "Breed cannot be more than 50 characters"],
    },
    category: {
      type: String,
      required: [true, "Please add category"],
      enum: [
        "dogs",
        "cats",
        "birds",
        "fish",
        "small-pets",
        "reptiles",
        "farm-animals",
        "other",
      ],
      lowercase: true,
    },
    age: {
      type: String,
      required: [true, "Please add age"],
      trim: true,
    },
    gender: {
      type: String,
      enum: ["Male", "Female"],
      required: [true, "Please specify gender"],
    },
    price: {
      type: Number,
      required: [true, "Please add a price"],
      min: [0, "Price cannot be negative"],
    },
    description: {
      type: String,
      required: [true, "Please add a description"],
      maxlength: [1000, "Description cannot be more than 1000 characters"],
    },
    images: [
      {
        type: String,
        required: true,
      },
    ],
    primaryImage: {
      type: String,
      required: true,
    },
    seller: {
      type: mongoose.Schema.ObjectId,
      ref: "User",
      required: [true, "Please add seller"],
    },
    location: {
      address: String,
      city: {
        type: String,
        required: [true, "Please add city"],
      },
      state: {
        type: String,
        required: [true, "Please add state"],
      },
      pincode: String,
      coordinates: {
        type: [Number], // [longitude, latitude]
        index: "2dsphere",
      },
    },
    healthStatus: {
      type: String,
      enum: ["excellent", "good", "fair", "poor"],
      default: "good",
    },
    vaccinationStatus: {
      type: String,
      enum: ["fully-vaccinated", "partially-vaccinated", "not-vaccinated"],
      default: "not-vaccinated",
    },
    isMicrochipped: {
      type: Boolean,
      default: false,
    },
    isNeutered: {
      type: Boolean,
      default: false,
    },
    tags: [
      {
        type: String,
        trim: true,
        lowercase: true,
      },
    ],
    weight: {
      type: Number,
      min: 0,
    },
    color: {
      type: String,
      trim: true,
    },
    specialNeeds: {
      type: String,
      maxlength: [
        500,
        "Special needs description cannot be more than 500 characters",
      ],
    },
    adoptionFee: {
      type: Number,
      default: 0,
      min: 0,
    },
    isAvailable: {
      type: Boolean,
      default: true,
    },
    isVerified: {
      type: Boolean,
      default: false,
    },
    views: {
      type: Number,
      default: 0,
    },
    favorites: [
      {
        type: mongoose.Schema.ObjectId,
        ref: "User",
      },
    ],
    featured: {
      type: Boolean,
      default: false,
    },
    priority: {
      type: Number,
      default: 0,
      min: 0,
      max: 10,
    },
    contactInfo: {
      phone: String,
      email: String,
      preferredContact: {
        type: String,
        enum: ["phone", "email", "both"],
        default: "both",
      },
    },
  },
  {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  }
);

// Indexes for better query performance
animalSchema.index({ category: 1 });
animalSchema.index({ "location.city": 1 });
animalSchema.index({ "location.state": 1 });
animalSchema.index({ price: 1 });
animalSchema.index({ seller: 1 });
animalSchema.index({ isAvailable: 1 });
animalSchema.index({ createdAt: -1 });
animalSchema.index({ views: -1 });
animalSchema.index({ tags: 1 });
animalSchema.index({ location: "2dsphere" }); // For geospatial queries

// Virtual for formatted price
animalSchema.virtual("formattedPrice").get(function () {
  return `₹${this.price.toLocaleString("en-IN")}`;
});

// Virtual for age in months (approximate)
animalSchema.virtual("ageInMonths").get(function () {
  const age = this.age.toLowerCase();
  if (age.includes("month")) {
    return parseInt(age) || 1;
  } else if (age.includes("year")) {
    return (parseInt(age) || 1) * 12;
  } else if (age.includes("week")) {
    return Math.round((parseInt(age) || 1) / 4.33);
  }
  return 1; // Default to 1 month
});

// Virtual for animal's full location
animalSchema.virtual("fullLocation").get(function () {
  if (!this.location) return "";
  return `${this.location.city}, ${this.location.state}`.trim();
});

// Instance method to increment views
animalSchema.methods.incrementViews = function () {
  this.views += 1;
  return this.save();
};

// Instance method to toggle favorite
animalSchema.methods.toggleFavorite = function (userId) {
  const index = this.favorites.indexOf(userId);
  if (index > -1) {
    this.favorites.splice(index, 1);
    return this.save();
  } else {
    this.favorites.push(userId);
    return this.save();
  }
};

// Instance method to mark as sold/unavailable
animalSchema.methods.markAsUnavailable = function () {
  this.isAvailable = false;
  return this.save();
};

// Static method to get animals by category
animalSchema.statics.getByCategory = function (category, limit = null) {
  const query = { category: category.toLowerCase(), isAvailable: true };
  if (limit) {
    return this.find(query).sort({ createdAt: -1 }).limit(limit);
  }
  return this.find(query).sort({ createdAt: -1 });
};

// Static method to get featured animals
animalSchema.statics.getFeatured = function (limit = 10) {
  return this.find({ isAvailable: true, featured: true })
    .sort({ priority: -1, createdAt: -1 })
    .limit(limit);
};

// Static method to search animals
animalSchema.statics.search = function (searchTerm, filters = {}) {
  const query = { isAvailable: true };

  // Text search
  if (searchTerm) {
    query.$or = [
      { name: { $regex: searchTerm, $options: "i" } },
      { breed: { $regex: searchTerm, $options: "i" } },
      { description: { $regex: searchTerm, $options: "i" } },
      { tags: { $in: [new RegExp(searchTerm, "i")] } },
    ];
  }

  // Apply filters
  if (filters.category) query.category = filters.category;
  if (filters.minPrice !== undefined)
    query.price = { ...query.price, $gte: filters.minPrice };
  if (filters.maxPrice !== undefined)
    query.price = { ...query.price, $lte: filters.maxPrice };
  if (filters.location)
    query["location.city"] = { $regex: filters.location, $options: "i" };
  if (filters.gender) query.gender = filters.gender;
  if (filters.healthStatus) query.healthStatus = filters.healthStatus;

  return this.find(query).sort(filters.sortBy || { createdAt: -1 });
};

// Static method to get popular animals
animalSchema.statics.getPopular = function (limit = 10) {
  return this.find({ isAvailable: true })
    .sort({ views: -1, createdAt: -1 })
    .limit(limit);
};

// Pre-save middleware to set primary image
animalSchema.pre("save", function (next) {
  if (this.images && this.images.length > 0 && !this.primaryImage) {
    this.primaryImage = this.images[0];
  }
  next();
});

module.exports = mongoose.model("Animal", animalSchema);
