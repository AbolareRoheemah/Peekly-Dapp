"use client"

import type React from "react"

import { useState, useEffect } from "react"
import { useRouter } from "next/navigation"
import { usePrivy } from "@privy-io/react-auth"
import Image from "next/image"
import { updateUserProfile, getUserProfile, uploadProfileImage } from "./action"

export default function SetupProfile() {
  const [name, setName] = useState("")
  const [profileImage, setProfileImage] = useState<File | null>(null)
  const [previewUrl, setPreviewUrl] = useState<string | null>(null)
  const [isLoading, setIsLoading] = useState(false)
  const [isUpdating, setIsUpdating] = useState(false)
  const router = useRouter()
  const { ready, authenticated, user } = usePrivy()

  // Redirect if not authenticated
  useEffect(() => {
    if (ready && !authenticated) {
      router.push("/sign-in");
    }
  }, [ready, authenticated, router]);

  // Check if user already has a profile (updating vs creating)
  useEffect(() => {
    const loadProfileData = async () => {
      if (ready && authenticated && user?.id) {
        const isUpdate = window.location.search.includes('update=true');
        if (isUpdate) {
          setIsUpdating(true);
          // Fetch current profile data
          try {
            const result = await getUserProfile(user.id);
            if (result.success && result.user) {
              if (result.user.username) {
                setName(result.user.username);
              }
              if (result.user.profileImage) {
                setPreviewUrl(result.user.profileImage);
              }
            }
          } catch (error) {
            console.error("Failed to load profile data:", error);
          }
        }
      }
    };
    
    loadProfileData();
  }, [ready, authenticated, user?.id]);

  // Show loading while checking authentication
  if (!ready) {
    return (
      <main className="min-h-screen bg-black flex items-center justify-center px-4">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-purple-500 mx-auto mb-4"></div>
          <p className="text-white">Loading...</p>
        </div>
      </main>
    );
  }

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (file) {
      // Validate file type
      if (!file.type.startsWith('image/')) {
        alert('Please select an image file')
        return
      }
      
      // Validate file size (max 5MB)
      const maxSize = 5 * 1024 * 1024 // 5MB
      if (file.size > maxSize) {
        alert('File size must be less than 5MB')
        return
      }
      
      setProfileImage(file)
      const url = URL.createObjectURL(file)
      setPreviewUrl(url)
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!name.trim() || !user?.id) return

    setIsLoading(true)

    try {
      console.log("Setting up profile for user:", user.id);
      
      let profileImageUrl: string | undefined;
      
      // Upload profile image if one was selected
      if (profileImage) {
        console.log("Uploading profile image...");
        const uploadResult = await uploadProfileImage(profileImage);
        
        if (uploadResult.success && uploadResult.imageUrl) {
          profileImageUrl = uploadResult.imageUrl;
          console.log("Profile image uploaded successfully:", profileImageUrl);
        } else {
          console.error("Failed to upload profile image:", uploadResult.error);
          alert("Failed to upload profile image. Please try again.");
          return;
        }
      }
      
      const result = await updateUserProfile(user.id, name.trim(), profileImageUrl);

      if (result.success) {
        console.log("Profile setup successful, redirecting to posts");
        // Redirect to posts page
        router.push("/posts");
      } else {
        console.error("Profile setup failed:", result.error);
        alert("Failed to create profile. Please try again.");
      }
    } catch (error) {
      console.error("Error creating profile:", error);
      alert("Failed to create profile. Please try again.");
    } finally {
      setIsLoading(false);
    }
  }

  return (
    <main className="min-h-screen bg-gradient-to-br from-slate-900 via-purple-900 to-slate-900 relative">
      {/* Animated background orbs */}
      <div className="absolute inset-0 overflow-hidden">
        <div className="absolute -top-40 -right-40 w-80 h-80 bg-purple-500/20 rounded-full blur-3xl animate-pulse"></div>
        <div className="absolute -bottom-40 -left-40 w-80 h-80 bg-blue-500/20 rounded-full blur-3xl animate-pulse delay-1000"></div>
        <div className="absolute top-1/2 left-1/2 transform -translate-x-1/2 -translate-y-1/2 w-96 h-96 bg-pink-500/10 rounded-full blur-3xl animate-pulse delay-500"></div>
      </div>
      
      <div className="relative z-0 min-h-screen flex items-center justify-center px-4 pt-20">
        <div className="w-full max-w-md mx-auto">
          <div className="text-center mb-8">
            <Image src="/peekly_improved2.png" alt="Peekly Logo" width={120} height={40} className="h-12 w-auto mx-auto mb-6" />
            <h1 className="text-3xl font-bold text-white mb-3 tracking-wide">
              {isUpdating ? "Update Your Profile" : "Complete Your Profile"}
            </h1>
            <p className="text-gray-300 text-lg">
              {isUpdating ? "Update your profile information" : "Add your photo and name to get started"}
            </p>
          </div>

          <form onSubmit={handleSubmit} className="bg-gray-900/80 backdrop-blur-sm rounded-2xl p-8 border border-purple-500/30 shadow-2xl">
          {/* Profile Image Upload */}
          <div className="mb-6">
            <label className="block text-sm font-medium text-purple-300 mb-4">Profile Photo</label>
            <div className="flex flex-col items-center">
              <div className="relative mb-4">
                {previewUrl ? (
                  <img
                    src={previewUrl || "/placeholder.svg"}
                    alt="Profile preview"
                    className="w-28 h-28 rounded-full object-cover border-3 border-purple-400 shadow-lg"
                  />
                ) : (
                  <div className="w-28 h-28 rounded-full bg-gradient-to-br from-purple-600/20 to-violet-600/20 border-3 border-purple-400 flex items-center justify-center shadow-lg">
                    <svg className="w-10 h-10 text-purple-300" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={2}
                        d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z"
                      />
                    </svg>
                  </div>
                )}
              </div>

              <label className="cursor-pointer bg-gradient-to-r from-purple-600 to-violet-600 text-white px-6 py-3 rounded-xl font-semibold shadow-lg hover:shadow-purple-500/25 transform hover:scale-105 transition-all duration-300">
                Choose Photo
                <input 
                  type="file" 
                  accept="image/*" 
                  onChange={handleImageUpload} 
                  className="hidden" 
                />
              </label>
            </div>
          </div>

          {/* Name Input */}
          <div className="mb-8">
            <label className="block text-sm font-medium text-purple-300 mb-3">Display Name</label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Enter your name"
              className="w-full px-4 py-4 bg-gray-800/50 border border-purple-500/30 rounded-xl text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-transparent transition-all duration-300 backdrop-blur-sm"
              required
            />
          </div>

          {/* Submit Button */}
          <button
            type="submit"
            disabled={!name.trim() || isLoading}
            className="w-full bg-gradient-to-r from-purple-600 to-violet-600 text-white py-4 rounded-xl font-bold text-lg hover:from-purple-700 hover:to-violet-700 transition-all duration-300 disabled:opacity-50 disabled:cursor-not-allowed shadow-lg hover:shadow-purple-500/25 transform hover:scale-105 disabled:transform-none disabled:hover:scale-100"
          >
            {isLoading ? (isUpdating ? "Updating..." : "Setting up...") : (isUpdating ? "Update Profile" : "Complete Setup")}
          </button>
        </form>
        </div>
      </div>
    </main>
  )
}
