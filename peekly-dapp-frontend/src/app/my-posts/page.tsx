"use client"

import Image from "next/image"
import { useState, useEffect, useRef, useCallback } from "react"
import { useAccount } from "wagmi"
// Removed payment-related imports since user can see their own posts
import { toast } from "sonner"
import { useRouter } from "next/navigation"
import { usePrivy } from "@privy-io/react-auth"
import Header from "@/components/header"

// Supported tokens configuration
const SUPPORTED_TOKENS = [
  {
    symbol: 'ETH',
    name: 'Ethereum',
    address: null, // null for native ETH
    decimals: 18,
  },
  {
    symbol: 'LSK',
    name: 'Lisk',
    address: process.env.NEXT_PUBLIC_LSK_TOKEN_ADDRESS as `0x${string}`,
    decimals: 18,
  },
  {
    symbol: 'USDC',
    name: 'USD Coin',
    address: process.env.NEXT_PUBLIC_USDC_TOKEN_ADDRESS as `0x${string}`,
    decimals: 6,
  },
]

// Helper to format date
function formatDate(dateString: string) {
  const date = new Date(dateString)
  return date.toLocaleDateString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
  })
}

// Helper to get price in selected token
function getTokenPrice(postPriceETH: number, tokenSymbol: string) {
  if (tokenSymbol === "LSK") {
    return +(postPriceETH * 4800).toFixed(2)
  }
  if (tokenSymbol === "USDC") {
    return +(postPriceETH * 4340).toFixed(2)
  }
  return postPriceETH
}

// Helper to check if URL is a video
function isVideoUrl(url: string) {
  // Check for common video extensions
  return /\.(mp4|webm|ogg|mov|m4v)$/i.test(url)
}

// Type for post (based on API response)
type User = {
  id: string
  username: string
  address: string
  profileImage: string | null
}

type Post = {
  likeCount: number
  buyersCount: number
  id: string
  user: User
  userId: string
  ipfs: string
  description: string
  price: number
  creatorAddress?: string | undefined
  createdAt: string
  isPurchased?: boolean
  purchaseDate?: string
  isLiked: boolean
  hasBought: boolean
}

// Removed payment status hook since user can always see their own posts

export default function MyPostsPage() {
  const [posts, setPosts] = useState<Post[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [page, setPage] = useState(1)
  const [hasMore, setHasMore] = useState(true)
  const [likingPostId, setLikingPostId] = useState<string | null>(null)

  // Modal for viewing media
  const [mediaModalOpen, setMediaModalOpen] = useState(false)
  const [mediaModalUrl, setMediaModalUrl] = useState<string | null>(null)
  const [mediaModalIsVideo, setMediaModalIsVideo] = useState(false)

  const { address, isConnected } = useAccount()
  const router = useRouter()

  // Use Privy for authentication and wallet info
  const { ready, authenticated, user, logout } = usePrivy()

  // Removed payment-related state since user can see their own posts

  // Fetch user's posts from API
  const fetchMyPosts = async (pageNum: number = 1, limit: number = 20) => {
    try {
      setLoading(true)
      setError(null)

      const params = new URLSearchParams({
        page: pageNum.toString(),
        limit: limit.toString(),
        userId: user?.id || "",
        walletAddress: address || "",
      })

      const response = await fetch(`/api/posts?${params}`)
      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.error || 'Failed to fetch posts')
      }

      if (data.success && data.posts) {
        // Filter posts to only show user's own posts
        const myPosts = data.posts.filter((post: Post) => post.userId === user?.id)
        
        if (pageNum === 1) {
          setPosts(myPosts)
        } else {
          setPosts(prev => [...prev, ...myPosts])
        }
        
        setHasMore(myPosts.length === limit)
        setPage(pageNum)
      } else {
        throw new Error(data.error || 'Failed to fetch posts')
      }
    } catch (err) {
      console.error('Error fetching posts:', err)
      setError(err instanceof Error ? err.message : 'An error occurred')
    } finally {
      setLoading(false)
    }
  }

  // Load posts on component mount
  useEffect(() => {
    if (ready && authenticated && user?.id) {
      fetchMyPosts()
    }
  }, [ready, authenticated, user?.id, address])

  // Handle like functionality
  const handleLike = async (postId: string, isCurrentlyLiked: boolean) => {
    if (!user?.id) {
      toast.error("Please sign in to like posts")
      return
    }

    try {
      setLikingPostId(postId)
      
      const response = await fetch('/api/handle-like', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          postId,
          userId: user.id,
          isLiked: !isCurrentlyLiked,
        }),
      })

      const data = await response.json()

      if (data.success) {
        setPosts(prev => prev.map(post => 
          post.id === postId 
            ? { 
                ...post, 
                isLiked: !isCurrentlyLiked,
                likeCount: isCurrentlyLiked ? post.likeCount - 1 : post.likeCount + 1
              }
            : post
        ))
        toast.success(data.message)
      } else {
        toast.error(data.error || 'Failed to update like')
      }
    } catch (error) {
      console.error('Error handling like:', error)
      toast.error('Failed to update like')
    } finally {
      setLikingPostId(null)
    }
  }

  // Handle media modal
  const handleOpenMediaModal = (url: string, isVideo: boolean) => {
    setMediaModalUrl(url)
    setMediaModalIsVideo(isVideo)
    setMediaModalOpen(true)
  }

  const handleCloseMediaModal = () => {
    setMediaModalOpen(false)
    setMediaModalUrl(null)
    setMediaModalIsVideo(false)
  }

  // Component for individual post - for user's own posts, always show content
  const PostItem = ({ post }: { post: Post }) => {
    // For user's own posts, always show content (no payment required)
    const isPaid = true; // User can always see their own posts
    const isVideo = isVideoUrl(post.ipfs)
    const mediaUrl = post.ipfs || "/placeholder.svg"
    
    // Calculate earnings (this would need to be fetched from the database)
    // For now, we'll use a placeholder calculation
    const earnings = post.buyersCount * post.price; // Simple calculation

    return (
      <div className="bg-white/5 backdrop-blur-xl border border-white/10 rounded-2xl overflow-hidden hover:border-purple-400/50 transition-all duration-300 shadow-2xl hover:shadow-purple-500/20">
        {/* Post Header */}
        <div className="p-4 border-b border-white/10 flex items-center gap-3">
          <div className="w-10 h-10 rounded-full flex items-center justify-center shrink-0 shadow-lg overflow-hidden">
            {post.user?.profileImage ? (
              <img 
                src={post.user.profileImage} 
                alt="Profile" 
                className="w-full h-full object-cover"
                onError={(e) => {
                  // Fallback to initials if image fails to load
                  const target = e.target as HTMLImageElement;
                  target.style.display = 'none';
                  const parent = target.parentElement;
                  if (parent) {
                    parent.innerHTML = `<div class="w-full h-full bg-gradient-to-r from-purple-500 to-violet-500 rounded-full flex items-center justify-center text-lg font-bold text-white">${post.user?.id ? post.user.id.slice(-3) : "U"}</div>`;
                  }
                }}
              />
            ) : (
              <div className="w-full h-full bg-gradient-to-r from-purple-500 to-violet-500 rounded-full flex items-center justify-center text-lg font-bold text-white">
                {post.user?.id ? post.user.id.slice(-3) : "U"}
              </div>
            )}
          </div>
          <div className="flex flex-col min-w-0">
            <span className="text-gray-200 text-sm font-bold truncate max-w-[120px] sm:max-w-[180px]">
              {post.user?.username || post.creatorAddress}
            </span>
            <span className="text-xs text-gray-400 font-medium">{formatDate(post.createdAt)}</span>
          </div>
          <div className="ml-auto text-purple-300 font-bold text-sm flex items-center gap-1">
            <span className="font-black">{post.price}</span>
            <span>ETH</span>
          </div>
        </div>

        {/* Post Content */}
        <div className="relative">
          {/* Media Content - Always show for user's own posts */}
          <div className="relative w-full">
            <div className="relative w-full">
              {isVideo ? (
                <video
                  src={mediaUrl}
                  controls
                  width={800}
                  height={300}
                  className="w-full h-64 sm:h-72 md:h-80 object-contain cursor-pointer"
                  style={{ objectFit: "contain" }}
                  onClick={() => handleOpenMediaModal(mediaUrl, true)}
                />
              ) : (
                <img
                  src={mediaUrl}
                  alt="Post content"
                  width={800}
                  height={300}
                  className="w-full h-64 sm:h-72 md:h-80 object-contain cursor-pointer"
                  style={{ objectFit: "contain" }}
                  onClick={() => handleOpenMediaModal(mediaUrl, false)}
                />
              )}
            </div>
          </div>

          {/* Post Description */}
          {post.description && (
            <div className="p-4">
              <p className="text-gray-200 text-sm leading-relaxed">
                {post.description}
              </p>
            </div>
          )}

          {/* Post Actions */}
          <div className="px-4 pb-4 flex items-center justify-between">
            <div className="flex items-center gap-4">
              <button
                onClick={() => handleLike(post.id, post.isLiked)}
                disabled={likingPostId === post.id}
                className="flex items-center gap-2 text-gray-400 hover:text-red-500 transition-colors disabled:opacity-50"
              >
                <svg
                  className={`w-5 h-5 ${post.isLiked ? 'text-red-500 fill-current' : ''}`}
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M4.318 6.318a4.5 4.5 0 000 6.364L12 20.364l7.682-7.682a4.5 4.5 0 00-6.364-6.364L12 7.636l-1.318-1.318a4.5 4.5 0 00-6.364 0z"
                  />
                </svg>
                <span className="text-sm font-medium">
                  {likingPostId === post.id ? '...' : post.likeCount}
                </span>
              </button>
              
              <div className="flex items-center gap-2 text-gray-400">
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                </svg>
                <span className="text-sm font-medium">{post.buyersCount} peeks</span>
              </div>
            </div>

            <div className="text-green-400 text-sm font-medium">
              <span className="flex items-center gap-1">
                <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 20 20">
                  <path d="M8.433 7.418c.155-.103.346-.196.567-.267v1.698a2.305 2.305 0 01-.567-.267C8.07 8.34 8 8.114 8 8c0-.114.07-.34.433-.582zM11 12.849v-1.698c.22.071.412.164.567.267.364.243.433.468.433.582 0 .114-.07.34-.433.582a2.305 2.305 0 01-.567.267z" />
                  <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm1-13a1 1 0 10-2 0v.092a4.535 4.535 0 00-1.676.662C6.602 6.234 6 7.009 6 8c0 .99.602 1.765 1.324 2.246.48.32 1.054.545 1.676.662v1.941c-.391-.127-.68-.317-.843-.504a1 1 0 10-1.51 1.31c.562.649 1.413 1.076 2.353 1.253V15a1 1 0 102 0v-.092a4.535 4.535 0 001.676-.662C13.398 13.766 14 12.991 14 12c0-.99-.602-1.765-1.324-2.246A4.535 4.535 0 0011 9.092V7.151c.391.127.68.317.843.504a1 1 0 101.511-1.31c-.563-.649-1.413-1.076-2.354-1.253V5z" clipRule="evenodd" />
                </svg>
                Earned {earnings.toFixed(4)} ETH
              </span>
            </div>
          </div>
        </div>
      </div>
    )
  }

  // Show loading state
  if (!ready) {
    return (
      <main className="min-h-screen bg-black flex items-center justify-center px-4">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-purple-500 mx-auto mb-4"></div>
          <p className="text-white">Loading...</p>
        </div>
      </main>
    )
  }

  // Show sign-in prompt if not authenticated
  if (!authenticated) {
    return (
      <main className="min-h-screen bg-black flex items-center justify-center px-4">
        <div className="text-center">
          <h1 className="text-2xl font-bold text-white mb-4">Please Sign In</h1>
          <p className="text-gray-400 mb-6">You need to be signed in to view your posts.</p>
          <button
            onClick={() => router.push('/sign-in')}
            className="bg-purple-600 hover:bg-purple-700 text-white px-6 py-3 rounded-lg font-semibold transition-colors"
          >
            Sign In
          </button>
        </div>
      </main>
    )
  }

  return (
    <main className="min-h-screen bg-black text-white">
      <div className="max-w-md md:max-w-2xl lg:max-w-3xl xl:max-w-4xl mx-auto px-4 py-4">
        <div className="mb-6">
          <h1 className="text-2xl md:text-3xl font-bold text-white mb-2">
            My Posts
          </h1>
          <p className="text-gray-400">
            Your created posts and earnings
          </p>
        </div>

        {loading && posts.length === 0 ? (
          <div className="flex justify-center py-12">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-purple-500"></div>
          </div>
        ) : error ? (
          <div className="text-center py-12">
            <p className="text-red-400 mb-4">{error}</p>
            <button
              onClick={() => fetchMyPosts()}
              className="bg-purple-600 hover:bg-purple-700 text-white px-6 py-2 rounded-lg font-semibold transition-colors"
            >
              Try Again
            </button>
          </div>
        ) : posts.length === 0 ? (
          <div className="text-center py-12">
            <div className="w-24 h-24 mx-auto mb-4 bg-gray-800 rounded-full flex items-center justify-center">
              <svg className="w-12 h-12 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
              </svg>
            </div>
            <h3 className="text-xl font-bold text-white mb-2">No Posts Yet</h3>
            <p className="text-gray-400 mb-6">You haven't created any posts yet.</p>
            <button
              onClick={() => router.push('/create')}
              className="bg-purple-600 hover:bg-purple-700 text-white px-6 py-3 rounded-lg font-semibold transition-colors"
            >
              Create Your First Post
            </button>
          </div>
        ) : (
          <div className="space-y-6">
            {posts.map((post) => (
              <PostItem key={post.id} post={post} />
            ))}
            
            {hasMore && (
              <div className="flex justify-center py-6">
                <button
                  onClick={() => fetchMyPosts(page + 1)}
                  disabled={loading}
                  className="bg-purple-600 hover:bg-purple-700 disabled:opacity-50 text-white px-6 py-2 rounded-lg font-semibold transition-colors"
                >
                  {loading ? 'Loading...' : 'Load More'}
                </button>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Media Modal */}
      {mediaModalOpen && mediaModalUrl && (
        <div 
          className="fixed inset-0 bg-black/90 z-50 flex items-center justify-center p-4"
          onClick={handleCloseMediaModal}
          style={{ cursor: "zoom-out" }}
        >
          <div 
            className="relative max-w-4xl max-h-[90vh] flex items-center justify-center"
            onClick={e => e.stopPropagation()}
          >
            <button
              onClick={handleCloseMediaModal}
              className="absolute top-2 right-2 z-10 bg-gray-800/80 hover:bg-gray-700 text-white rounded-full p-2"
              aria-label="Close"
            >
              <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
            {mediaModalIsVideo ? (
              <video
                src={mediaModalUrl}
                controls
                autoPlay
                className="max-w-full max-h-[80vh] rounded-lg bg-black"
                style={{ background: "#000" }}
              />
            ) : (
              <img
                src={mediaModalUrl}
                alt="Post content"
                width={900}
                height={600}
                className="max-w-full max-h-[80vh] rounded-lg"
                style={{ objectFit: "contain" }}
              />
            )}
          </div>
        </div>
      )}
    </main>
  )
}
