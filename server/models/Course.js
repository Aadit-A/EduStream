const mongoose = require("mongoose");

// Course schema — each course belongs to one instructor via instructorId
const courseSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: [true, "Course title is required"],
      trim: true,
    },
    category: {
      type: String,
      required: [true, "Category is required"],
    },
    description: {
      type: String,
      default: "",
    },
    status: {
      type: String,
      enum: ["draft", "published"],
      default: "draft",
    },
    // Whether the instructor has finished adding all modules/weeks to this course
    isContentComplete: {
      type: Boolean,
      default: false,
    },
    // Reference to the User who created this course
    instructorId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: [true, "Instructor ID is required"],
    },
  },
  {
    timestamps: true,
    // Convert _id to id for frontend compatibility
    toJSON: {
      virtuals: true,
      transform: function (doc, ret) {
        ret.id = ret._id;
        delete ret._id;
        delete ret.__v;
      },
    },
  }
);

module.exports = mongoose.model("Course", courseSchema);
