import mongoose from 'mongoose';

const postSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: true,
      trim: true,
      minlength: 3,
      maxlength: 140
    },
    slug: {
      type: String,
      required: true,
      unique: true,
      index: true
    },
    excerpt: {
      type: String,
      trim: true,
      maxlength: 280,
      default: ''
    },
    content: {
      type: String,
      required: true,
      trim: true,
      minlength: 20
    },
    coverImage: {
      type: String,
      trim: true,
      default: ''
    },
    tags: {
      type: [String],
      default: []
    },
    status: {
      type: String,
      enum: ['draft', 'published'],
      default: 'draft'
    },
    featured: {
      type: Boolean,
      default: false
    },
    likes: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User'
      }
    ],
    commentCount: {
      type: Number,
      default: 0
    },
    author: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true
    },
    publishedAt: {
      type: Date,
      default: null
    }
  },
  {
    timestamps: true,
    toJSON: {
      transform(_document, returnedObject) {
        returnedObject.id = returnedObject._id;
        returnedObject.likeCount = Array.isArray(returnedObject.likes) ? returnedObject.likes.length : 0;
        delete returnedObject._id;
        delete returnedObject.__v;
        return returnedObject;
      }
    }
  }
);

export const Post = mongoose.model('Post', postSchema);
