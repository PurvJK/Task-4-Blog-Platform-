import express from 'express';
import { Comment } from '../models/Comment.js';
import { Post } from '../models/Post.js';
import { requireAuth, canAccessResource } from '../middleware/auth.js';
import { createUniqueSlug } from '../utils/slugify.js';

const router = express.Router();

function normalizeObject(value) {
  if (!value || typeof value !== 'object') {
    return value;
  }

  const normalized = { ...value };

  if (normalized._id && !normalized.id) {
    normalized.id = normalized._id;
  }

  if (normalized.author && normalized.author._id && !normalized.author.id) {
    normalized.author = {
      ...normalized.author,
      id: normalized.author._id
    };
  }

  return normalized;
}

function serializeComment(comment) {
  const plain = comment && typeof comment.toJSON === 'function' ? comment.toJSON() : normalizeObject(comment);
  const normalized = normalizeObject(plain);

  if (normalized._id) {
    delete normalized._id;
  }

  if (normalized.author && normalized.author._id) {
    delete normalized.author._id;
  }

  return normalized;
}

function serializePost(post, userId = null) {
  const plain = post && typeof post.toJSON === 'function' ? post.toJSON() : normalizeObject(post);
  const normalized = normalizeObject(plain);

  if (normalized._id) {
    delete normalized._id;
  }

  if (normalized.author && normalized.author._id) {
    delete normalized.author._id;
  }

  return {
    ...normalized,
    likeCount: Array.isArray(normalized.likes) ? normalized.likes.length : 0,
    isLiked: Boolean(
      userId &&
        Array.isArray(normalized.likes) &&
        normalized.likes.some((likeId) => String(likeId) === String(userId))
    )
  };
}

function normalizeTags(tagsInput) {
  if (Array.isArray(tagsInput)) {
    return tagsInput.map((tag) => String(tag).trim()).filter(Boolean);
  }

  if (typeof tagsInput === 'string') {
    return tagsInput
      .split(',')
      .map((tag) => tag.trim())
      .filter(Boolean);
  }

  return [];
}

function buildExcerpt(excerpt, content) {
  if (excerpt && String(excerpt).trim()) {
    return String(excerpt).trim();
  }

  return String(content || '')
    .trim()
    .replace(/\s+/g, ' ')
    .slice(0, 220);
}

async function handleListPosts(req, res) {
  const q = String(req.query.q || '').trim();
  const tag = String(req.query.tag || '').trim();
  const mine = String(req.query.mine || '').trim() === 'true';
  const status = String(req.query.status || 'published').trim();
  const page = Math.max(Number(req.query.page || 1), 1);
  const limit = Math.min(Math.max(Number(req.query.limit || 9), 1), 24);

  const conditions = [];

  if (mine) {
    conditions.push({ author: req.user.id });
  } else if (status !== 'all') {
    conditions.push({ status: status === 'draft' ? 'draft' : 'published' });
  }

  if (tag) {
    conditions.push({ tags: tag });
  }

  if (q) {
    const search = new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    conditions.push({
      $or: [{ title: search }, { excerpt: search }, { content: search }, { tags: search }]
    });
  }

  const filter = conditions.length ? { $and: conditions } : {};

  const total = await Post.countDocuments(filter);
  const posts = await Post.find(filter)
    .populate('author', 'name bio avatarUrl role createdAt')
    .sort({ publishedAt: -1, createdAt: -1 })
    .skip((page - 1) * limit)
    .limit(limit)
    .lean();

  return res.json({
    posts: posts.map((post) => serializePost(post, req.user?.id)),
    page,
    limit,
    total,
    totalPages: Math.max(Math.ceil(total / limit), 1)
  });
}

router.get('/', async (req, res) => {
  const mine = String(req.query.mine || '').trim() === 'true';

  if (mine) {
    return requireAuth(req, res, async () => {
      await handleListPosts(req, res);
    });
  }

  return handleListPosts(req, res);
});

router.get('/slug/:slug', async (req, res) => {
  const post = await Post.findOne({ slug: req.params.slug }).populate('author', 'name bio avatarUrl role createdAt');

  if (!post) {
    return res.status(404).json({ message: 'Post not found' });
  }

  const canView = post.status === 'published' || canAccessResource(post.author._id, req.user);

  if (!canView) {
    return res.status(404).json({ message: 'Post not found' });
  }

  const comments = await Comment.find({ post: post._id })
    .populate('author', 'name bio avatarUrl role createdAt')
    .sort({ createdAt: 1 })
    .lean();

  return res.json({
    post: serializePost(post, req.user?.id),
    comments: comments.map(serializeComment)
  });
});

router.post('/', requireAuth, async (req, res) => {
  const { title, excerpt, content, coverImage = '', tags = [], status = 'draft', featured = false } = req.body;

  if (!title || !content) {
    return res.status(400).json({ message: 'Title and content are required' });
  }

  const normalizedStatus = status === 'published' ? 'published' : 'draft';
  const post = await Post.create({
    title: String(title).trim(),
    slug: createUniqueSlug(title),
    excerpt: buildExcerpt(excerpt, content),
    content: String(content).trim(),
    coverImage: String(coverImage).trim(),
    tags: normalizeTags(tags),
    status: normalizedStatus,
    featured: Boolean(featured),
    author: req.user.id,
    publishedAt: normalizedStatus === 'published' ? new Date() : null
  });

  const populatedPost = await Post.findById(post._id).populate('author', 'name bio avatarUrl role createdAt');
  return res.status(201).json({ post: serializePost(populatedPost, req.user.id) });
});

router.patch('/:id', requireAuth, async (req, res) => {
  const post = await Post.findById(req.params.id);

  if (!post) {
    return res.status(404).json({ message: 'Post not found' });
  }

  if (!canAccessResource(post.author, req.user)) {
    return res.status(403).json({ message: 'You do not have permission to edit this post' });
  }

  const { title, excerpt, content, coverImage, tags, status, featured } = req.body;

  if (typeof title === 'string' && title.trim()) {
    post.title = title.trim();
    post.slug = createUniqueSlug(title);
  }

  if (typeof excerpt !== 'undefined') {
    post.excerpt = buildExcerpt(excerpt, content || post.content);
  }

  if (typeof content === 'string' && content.trim()) {
    post.content = content.trim();
  }

  if (typeof coverImage === 'string') {
    post.coverImage = coverImage.trim();
  }

  if (typeof tags !== 'undefined') {
    post.tags = normalizeTags(tags);
  }

  if (typeof featured !== 'undefined') {
    post.featured = Boolean(featured);
  }

  if (status === 'draft' || status === 'published') {
    post.status = status;
    post.publishedAt = status === 'published' && !post.publishedAt ? new Date() : post.publishedAt;

    if (status === 'draft') {
      post.publishedAt = null;
    }
  }

  await post.save();
  const populatedPost = await Post.findById(post._id).populate('author', 'name bio avatarUrl role createdAt');
  return res.json({ post: serializePost(populatedPost, req.user.id) });
});

router.delete('/:id', requireAuth, async (req, res) => {
  const post = await Post.findById(req.params.id);

  if (!post) {
    return res.status(404).json({ message: 'Post not found' });
  }

  if (!canAccessResource(post.author, req.user)) {
    return res.status(403).json({ message: 'You do not have permission to delete this post' });
  }

  await Comment.deleteMany({ post: post._id });
  await post.deleteOne();

  return res.json({ message: 'Post deleted' });
});

router.post('/:id/like', requireAuth, async (req, res) => {
  const post = await Post.findById(req.params.id);

  if (!post) {
    return res.status(404).json({ message: 'Post not found' });
  }

  const userId = String(req.user.id);
  const alreadyLiked = post.likes.some((likeId) => String(likeId) === userId);

  if (alreadyLiked) {
    post.likes = post.likes.filter((likeId) => String(likeId) !== userId);
  } else {
    post.likes.push(req.user.id);
  }

  await post.save();
  return res.json({ liked: !alreadyLiked, likeCount: post.likes.length });
});

router.post('/:id/comments', requireAuth, async (req, res) => {
  const content = String(req.body.content || '').trim();

  if (!content) {
    return res.status(400).json({ message: 'Comment content is required' });
  }

  const post = await Post.findById(req.params.id);

  if (!post || post.status !== 'published') {
    return res.status(404).json({ message: 'Post not found' });
  }

  const comment = await Comment.create({
    post: post._id,
    author: req.user.id,
    content
  });

  post.commentCount += 1;
  await post.save();

  const populatedComment = await Comment.findById(comment._id).populate('author', 'name bio avatarUrl role createdAt');
  return res.status(201).json({ comment: serializeComment(populatedComment) });
});

router.delete('/comments/:commentId', requireAuth, async (req, res) => {
  const comment = await Comment.findById(req.params.commentId);

  if (!comment) {
    return res.status(404).json({ message: 'Comment not found' });
  }

  const post = await Post.findById(comment.post);

  if (!post) {
    return res.status(404).json({ message: 'Post not found' });
  }

  if (!canAccessResource(comment.author, req.user) && !canAccessResource(post.author, req.user)) {
    return res.status(403).json({ message: 'You do not have permission to delete this comment' });
  }

  await comment.deleteOne();
  post.commentCount = Math.max((post.commentCount || 1) - 1, 0);
  await post.save();

  return res.json({ message: 'Comment deleted' });
});

export { router as postsRouter };
