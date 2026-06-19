import mongoose from 'mongoose';

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      minlength: 2,
      maxlength: 80
    },
    email: {
      type: String,
      required: true,
      trim: true,
      lowercase: true,
      unique: true,
      index: true
    },
    passwordHash: {
      type: String,
      required: true,
      select: false
    },
    bio: {
      type: String,
      trim: true,
      maxlength: 240,
      default: ''
    },
    avatarUrl: {
      type: String,
      trim: true,
      default: ''
    },
    role: {
      type: String,
      enum: ['reader', 'author', 'admin'],
      default: 'author'
    }
  },
  {
    timestamps: true,
    toJSON: {
      transform(_document, returnedObject) {
        returnedObject.id = returnedObject._id;
        delete returnedObject._id;
        delete returnedObject.passwordHash;
        delete returnedObject.__v;
        return returnedObject;
      }
    }
  }
);

export const User = mongoose.model('User', userSchema);
