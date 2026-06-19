import { useEffect, useMemo, useState } from 'react';
import { Link, NavLink, Route, Routes, useLocation, useNavigate } from 'react-router-dom';

const API_BASE = '';

function getToken() {
  return localStorage.getItem('blog_token');
}

function setToken(token) {
  if (token) {
    localStorage.setItem('blog_token', token);
  } else {
    localStorage.removeItem('blog_token');
  }
}

async function request(url, options = {}) {
  const token = getToken();
  const headers = new Headers(options.headers || {});

  if (token && !headers.has('Authorization')) {
    headers.set('Authorization', `Bearer ${token}`);
  }

  if (!(options.body instanceof FormData) && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const response = await fetch(`${API_BASE}${url}`, {
    ...options,
    credentials: 'include',
    headers
  });

  const contentType = response.headers.get('content-type') || '';
  const responseBody = contentType.includes('application/json')
    ? await response.json()
    : await response.text();

  if (!response.ok) {
    const message =
      (responseBody && typeof responseBody === 'object' && responseBody.message) ||
      'Something went wrong';
    throw new Error(message);
  }

  return responseBody;
}

function formatDate(value) {
  if (!value) return '—';
  return new Intl.DateTimeFormat('en', {
    month: 'short',
    day: 'numeric',
    year: 'numeric'
  }).format(new Date(value));
}

function readTime(content = '') {
  const words = content.trim().split(/\s+/).filter(Boolean).length;
  return Math.max(1, Math.round(words / 200));
}

function useAuth() {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let isMounted = true;

    async function loadUser() {
      const token = getToken();
      if (!token) {
        if (isMounted) {
          setUser(null);
          setLoading(false);
        }
        return;
      }

      try {
        const data = await request('/api/auth/me');
        if (isMounted) {
          setUser(data.user || null);
        }
      } catch {
        if (isMounted) {
          setUser(null);
          setToken(null);
        }
      } finally {
        if (isMounted) {
          setLoading(false);
        }
      }
    }

    loadUser();

    return () => {
      isMounted = false;
    };
  }, []);

  return { user, loading, setUser };
}

function App() {
  const navigate = useNavigate();
  const location = useLocation();
  const { user, loading, setUser } = useAuth();

  const [posts, setPosts] = useState([]);
  const [featuredPost, setFeaturedPost] = useState(null);
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState('published');
  const [tagFilter, setTagFilter] = useState('all');
  const [page, setPage] = useState(1);
  const [pagination, setPagination] = useState({ totalPages: 1, page: 1, total: 0 });
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [form, setForm] = useState({
    title: '',
    excerpt: '',
    content: '',
    coverImage: '',
    tags: '',
    status: 'draft'
  });
  const [authMode, setAuthMode] = useState('login');
  const [authForm, setAuthForm] = useState({
    name: '',
    email: '',
    password: '',
    bio: ''
  });
  const [authError, setAuthError] = useState('');
  const [myPosts, setMyPosts] = useState([]);
  const [selectedSlug, setSelectedSlug] = useState('');
  const [selectedPost, setSelectedPost] = useState(null);
  const [selectedComments, setSelectedComments] = useState([]);
  const [commentText, setCommentText] = useState('');

  const allTags = useMemo(() => {
    const tags = new Set();
    posts.forEach((post) => post.tags.forEach((tag) => tags.add(tag)));
    return Array.from(tags);
  }, [posts]);

  async function loadPosts() {
    try {
      const params = new URLSearchParams({
        q: query,
        status,
        page: String(page),
        limit: '9'
      });

      if (tagFilter !== 'all') {
        params.set('tag', tagFilter);
      }

      const data = await request(`/api/posts?${params.toString()}`);
      setPosts(data.posts || []);
      setPagination({
        totalPages: data.totalPages || 1,
        page: data.page || 1,
        total: data.total || 0
      });
      if (!featuredPost && data.posts?.length) {
        setFeaturedPost(data.posts[0]);
      }
    } catch (error) {
      console.error(error);
    }
  }

  async function loadMyPosts() {
    if (!user) return;
    try {
      const data = await request('/api/posts?mine=true');
      setMyPosts(data.posts || []);
    } catch (error) {
      console.error(error);
    }
  }

  async function loadPost(slug) {
    try {
      const data = await request(`/api/posts/slug/${slug}`);
      setSelectedPost(data.post || null);
      setSelectedComments(data.comments || []);
      setSelectedSlug(slug);
    } catch (error) {
      console.error(error);
      setSelectedPost(null);
      setSelectedComments([]);
    }
  }

  useEffect(() => {
    loadPosts();
  }, [query, status, tagFilter, page]);

  useEffect(() => {
    loadMyPosts();
  }, [user]);

  useEffect(() => {
    const slug = location.pathname.replace('/post/', '');
    if (location.pathname.startsWith('/post/')) {
      loadPost(slug);
    } else {
      setSelectedPost(null);
      setSelectedComments([]);
    }
  }, [location.pathname]);

  const handleSubmitPost = async (event) => {
    event.preventDefault();
    if (!user) return;

    setIsSubmitting(true);
    try {
      const payload = {
        title: form.title,
        excerpt: form.excerpt,
        content: form.content,
        coverImage: form.coverImage,
        tags: form.tags
          .split(',')
          .map((tag) => tag.trim())
          .filter(Boolean),
        status: form.status
      };

      if (form.title && form.content) {
        const result = await request('/api/posts', {
          method: 'POST',
          body: JSON.stringify(payload)
        });
        setForm({
          title: '',
          excerpt: '',
          content: '',
          coverImage: '',
          tags: '',
          status: 'draft'
        });
        loadPosts();
        loadMyPosts();
        if (result.post?.slug) {
          navigate(`/post/${result.post.slug}`);
        }
      }
    } catch (error) {
      console.error(error);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleUpdatePost = async (postId, updates) => {
    if (!user) return;

    try {
      await request(`/api/posts/${postId}`, {
        method: 'PATCH',
        body: JSON.stringify(updates)
      });
      loadPosts();
      loadMyPosts();
      if (selectedPost?.id === postId) {
        loadPost(selectedPost.slug);
      }
    } catch (error) {
      console.error(error);
    }
  };

  const handleDeletePost = async (postId) => {
    if (!user) return;
    try {
      await request(`/api/posts/${postId}`, { method: 'DELETE' });
      loadPosts();
      loadMyPosts();
      if (selectedPost?.id === postId) {
        navigate('/');
      }
    } catch (error) {
      console.error(error);
    }
  };

  const handleLike = async (postId) => {
    if (!user) return;
    try {
      const response = await request(`/api/posts/${postId}/like`, {
        method: 'POST'
      });
      loadPosts();
      if (selectedPost?.id === postId) {
        const updatedPost = { ...selectedPost, likeCount: response.likeCount };
        setSelectedPost(updatedPost);
      }
    } catch (error) {
      console.error(error);
    }
  };

  const handleSubmitComment = async (event) => {
    event.preventDefault();
    if (!user || !selectedPost) return;

    try {
      await request(`/api/posts/${selectedPost.id}/comments`, {
        method: 'POST',
        body: JSON.stringify({ content: commentText })
      });
      setCommentText('');
      loadPost(selectedPost.slug);
    } catch (error) {
      console.error(error);
    }
  };

  const handleDeleteComment = async (commentId) => {
    if (!user) return;
    try {
      await request(`/api/posts/comments/${commentId}`, { method: 'DELETE' });
      loadPost(selectedPost.slug);
    } catch (error) {
      console.error(error);
    }
  };

  const handleAuth = async (event) => {
    event.preventDefault();
    setAuthError('');

    try {
      const url = authMode === 'register' ? '/api/auth/register' : '/api/auth/login';
      const payload =
        authMode === 'register'
          ? {
              name: authForm.name,
              email: authForm.email,
              password: authForm.password,
              bio: authForm.bio
            }
          : {
              email: authForm.email,
              password: authForm.password
            };

      const data = await request(url, {
        method: 'POST',
        body: JSON.stringify(payload)
      });

      setToken(data.token || null);
      setUser(data.user || null);
      setAuthForm({ name: '', email: '', password: '', bio: '' });
      navigate('/');
    } catch (error) {
      setAuthError(error.message);
    }
  };

  const handleLogout = async () => {
    try {
      await request('/api/auth/logout', { method: 'POST' });
    } catch (error) {
      console.error(error);
    } finally {
      setToken(null);
      setUser(null);
      navigate('/');
    }
  };

  return (
    <div className="app-shell">
      <header className="top-nav">
        <div className="nav-brand">
          <NavLink to="/">Blog Platform</NavLink>
        </div>
        <div className="nav-links">
          <NavLink to="/">Home</NavLink>
          {user && <NavLink to="/dashboard">Dashboard</NavLink>}
        </div>
        <div className="nav-actions">
          {user ? (
            <>
              <span className="user-chip">{user.name}</span>
              <button className="button button-secondary" onClick={handleLogout}>
                Logout
              </button>
            </>
          ) : (
            <button className="button" onClick={() => navigate('/login')}>
              Sign in
            </button>
          )}
        </div>
      </header>

      <main className="page-content">
        {loading ? (
          <div className="loading-screen">Loading your space...</div>
        ) : (
          <Routes>
          <Route
            path="/"
            element={
              <>
                <section className="hero-card">
                  <div className="hero-overlay" />
                  <div className="hero-content">
                    <p className="eyebrow">Featured Story</p>
                    <h1>{featuredPost?.title || 'Stories that inspire'}</h1>
                    <p>{featuredPost?.excerpt || 'Discover thoughtful articles, ideas, and updates from the community.'}</p>
                    <div className="hero-actions">
                      {featuredPost && (
                        <Link className="button" to={`/post/${featuredPost.slug}`}>
                          Read article
                        </Link>
                      )}
                      <span className="stat-pill">{pagination.total} stories</span>
                    </div>
                    {featuredPost && (
                      <div className="hero-meta">
                        <span>{featuredPost.author?.name}</span>
                        <span>{formatDate(featuredPost.createdAt)}</span>
                        <span>{featuredPost.likeCount} likes</span>
                      </div>
                    )}
                  </div>
                </section>

                <section className="toolbar-panel">
                  <div className="toolbar">
                    <input
                      value={query}
                      onChange={(event) => {
                        setQuery(event.target.value);
                        setPage(1);
                      }}
                      placeholder="Search stories"
                    />
                    <select value={status} onChange={(event) => setStatus(event.target.value)}>
                      <option value="published">Published</option>
                      <option value="draft">Drafts</option>
                      <option value="all">All</option>
                    </select>
                    <select value={tagFilter} onChange={(event) => setTagFilter(event.target.value)}>
                      <option value="all">All tags</option>
                      {allTags.map((tag) => (
                        <option key={tag} value={tag}>
                          {tag}
                        </option>
                      ))}
                    </select>
                  </div>
                </section>

                <section className="post-grid">
                  {posts.length === 0 ? (
                    <div className="empty-state">
                      <h3>No posts found</h3>
                      <p>Try a different keyword or tag to discover more stories.</p>
                    </div>
                  ) : (
                    posts.map((post) => (
                      <article className="post-card" key={post.id}>
                        <img src={post.coverImage || 'https://images.unsplash.com/photo-1499750310107-5fef28a66643?auto=format&fit=crop&w=900&q=80'} alt={post.title} />
                        <div className="post-card-body">
                          <div className="meta-row">
                            <span>{post.author?.name || 'Author'}</span>
                            <span>{formatDate(post.createdAt)}</span>
                          </div>
                          <h3>{post.title}</h3>
                          <p>{post.excerpt || post.content.slice(0, 140)}</p>
                          <div className="tag-row">
                            {post.tags.map((tag) => (
                              <span key={tag}>{tag}</span>
                            ))}
                          </div>
                          <div className="post-card-footer">
                            <Link className="button button-secondary" to={`/post/${post.slug}`}>
                              View post
                            </Link>
                            <span>{post.likeCount} likes</span>
                          </div>
                        </div>
                      </article>
                    ))
                  )}
                </section>

                <div className="pagination">
                  <button disabled={page <= 1} onClick={() => setPage((current) => Math.max(1, current - 1))}>
                    Previous
                  </button>
                  <span>
                    Page {pagination.page} of {pagination.totalPages}
                  </span>
                  <button disabled={page >= pagination.totalPages} onClick={() => setPage((current) => current + 1)}>
                    Next
                  </button>
                </div>
              </>
            }
          />
          <Route
            path="/post/:slug"
            element={
              <section className="detail-layout">
                {selectedPost ? (
                  <>
                    <article className="post-detail">
                      <img src={selectedPost.coverImage || 'https://images.unsplash.com/photo-1499750310107-5fef28a66643?auto=format&fit=crop&w=1200&q=80'} alt={selectedPost.title} />
                      <div className="post-detail-body">
                        <div className="meta-row">
                          <span>{selectedPost.author?.name}</span>
                          <span>{formatDate(selectedPost.createdAt)}</span>
                          <span>{readTime(selectedPost.content)} min read</span>
                        </div>
                        <h1>{selectedPost.title}</h1>
                        <p>{selectedPost.excerpt}</p>
                        <div className="tag-row">
                          {selectedPost.tags.map((tag) => (
                            <span key={tag}>{tag}</span>
                          ))}
                        </div>
                        <div className="content-text">{selectedPost.content.split('\n').map((line, index) => <p key={index}>{line}</p>)}</div>
                        <div className="post-actions">
                          <button className="button button-secondary" onClick={() => handleLike(selectedPost.id)}>
                            {selectedPost.isLiked ? 'Unlike' : 'Like'} ({selectedPost.likeCount})
                          </button>
                          {user && user.id === selectedPost.author?.id && (
                            <>
                              <button className="button button-secondary" onClick={() => handleUpdatePost(selectedPost.id, { status: selectedPost.status === 'published' ? 'draft' : 'published' })}>
                                {selectedPost.status === 'published' ? 'Move to draft' : 'Publish'}
                              </button>
                              <button className="button button-danger" onClick={() => handleDeletePost(selectedPost.id)}>
                                Delete
                              </button>
                            </>
                          )}
                        </div>
                      </div>
                    </article>
                    <aside className="comment-panel">
                      <h2>Comments</h2>
                      {user ? (
                        <form className="comment-form" onSubmit={handleSubmitComment}>
                          <textarea value={commentText} onChange={(event) => setCommentText(event.target.value)} placeholder="Leave a comment" />
                          <button className="button" type="submit">Post comment</button>
                        </form>
                      ) : (
                        <p>Please sign in to leave a comment.</p>
                      )}
                      <div className="comment-list">
                        {selectedComments.map((comment) => (
                          <div className="comment-item" key={comment.id}>
                            <div className="meta-row">
                              <strong>{comment.author?.name}</strong>
                              <span>{formatDate(comment.createdAt)}</span>
                            </div>
                            <p>{comment.content}</p>
                            {(user && (user.id === comment.author?.id || user.id === selectedPost.author?.id)) && (
                              <button className="button button-danger small" onClick={() => handleDeleteComment(comment.id)}>
                                Delete
                              </button>
                            )}
                          </div>
                        ))}
                      </div>
                    </aside>
                  </>
                ) : (
                  <p>Loading post...</p>
                )}
              </section>
            }
          />
          <Route
            path="/dashboard"
            element={
              user ? (
                <section className="dashboard-layout">
                  <div className="dashboard-editor">
                    <h2>Create a post</h2>
                    <form className="editor-form" onSubmit={handleSubmitPost}>
                      <input value={form.title} onChange={(event) => setForm({ ...form, title: event.target.value })} placeholder="Post title" />
                      <input value={form.coverImage} onChange={(event) => setForm({ ...form, coverImage: event.target.value })} placeholder="Cover image URL" />
                      <input value={form.excerpt} onChange={(event) => setForm({ ...form, excerpt: event.target.value })} placeholder="Short excerpt" />
                      <textarea value={form.content} onChange={(event) => setForm({ ...form, content: event.target.value })} placeholder="Write your story..." rows="10" />
                      <input value={form.tags} onChange={(event) => setForm({ ...form, tags: event.target.value })} placeholder="Tags (comma separated)" />
                      <select value={form.status} onChange={(event) => setForm({ ...form, status: event.target.value })}>
                        <option value="draft">Draft</option>
                        <option value="published">Publish now</option>
                      </select>
                      <button className="button" type="submit" disabled={isSubmitting}>
                        {isSubmitting ? 'Saving...' : 'Save post'}
                      </button>
                    </form>
                  </div>
                  <div className="dashboard-posts">
                    <h2>Your posts</h2>
                    {myPosts.map((post) => (
                      <div className="dashboard-post-item" key={post.id}>
                        <div>
                          <h3>{post.title}</h3>
                          <p>{post.status}</p>
                        </div>
                        <div className="dashboard-actions">
                          <button className="button button-secondary" onClick={() => navigate(`/post/${post.slug}`)}>Open</button>
                          <button className="button button-secondary" onClick={() => handleUpdatePost(post.id, { status: post.status === 'published' ? 'draft' : 'published' })}>
                            {post.status === 'published' ? 'Draft' : 'Publish'}
                          </button>
                          <button className="button button-danger" onClick={() => handleDeletePost(post.id)}>
                            Delete
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </section>
              ) : (
                <section className="auth-panel">
                  <div>
                    <h2>Sign in to manage posts</h2>
                    <p>Create stories, publish updates, and comment on articles.</p>
                  </div>
                </section>
              )
            }
          />
          <Route
            path="/login"
            element={
              <section className="auth-panel">
                <div className="auth-card">
                  <div className="auth-tabs">
                    <button className={authMode === 'login' ? 'active' : ''} onClick={() => setAuthMode('login')}>
                      Login
                    </button>
                    <button className={authMode === 'register' ? 'active' : ''} onClick={() => setAuthMode('register')}>
                      Register
                    </button>
                  </div>
                  <form onSubmit={handleAuth}>
                    {authMode === 'register' && (
                      <input value={authForm.name} onChange={(event) => setAuthForm({ ...authForm, name: event.target.value })} placeholder="Full name" />
                    )}
                    <input value={authForm.email} onChange={(event) => setAuthForm({ ...authForm, email: event.target.value })} placeholder="Email" type="email" />
                    <input value={authForm.password} onChange={(event) => setAuthForm({ ...authForm, password: event.target.value })} placeholder="Password" type="password" />
                    {authMode === 'register' && (
                      <textarea value={authForm.bio} onChange={(event) => setAuthForm({ ...authForm, bio: event.target.value })} placeholder="Short bio" rows="3" />
                    )}
                    {authError && <p className="auth-error">{authError}</p>}
                    <button className="button" type="submit">
                      {authMode === 'register' ? 'Create account' : 'Login'}
                    </button>
                  </form>
                </div>
              </section>
            }
          />
          </Routes>
        )}
      </main>
    </div>
  );
}

export default App;
