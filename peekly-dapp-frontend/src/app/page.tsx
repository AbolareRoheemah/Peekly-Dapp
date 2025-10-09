"use client"

import { useRouter } from "next/navigation"
import { ArrowRight, Sparkles, Users, DollarSign, Shield } from "lucide-react"
import Image from "next/image"

export default function Home() {
  const router = useRouter()

  const handleLogin = () => {
    router.push("/setup-profile")
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-900 via-black to-purple-900">
      {/* Background Effects */}
      <div className="absolute inset-0 overflow-hidden">
        <div className="absolute -top-40 -right-40 w-80 h-80 bg-purple-500 rounded-full mix-blend-multiply filter blur-xl opacity-20 animate-pulse"></div>
        <div className="absolute -bottom-40 -left-40 w-80 h-80 bg-violet-500 rounded-full mix-blend-multiply filter blur-xl opacity-20 animate-pulse"></div>
      </div>

      <main className="relative z-10">
        {/* Header */}
        {/* <header className="px-6 py-8">
          <div className="max-w-7xl mx-auto flex items-center justify-between">
            <Image src="/peekly_improved2.png" alt="Peekly" width={150} height={50} className="h-12 w-auto" />
            <button
              onClick={handleLogin}
              className="bg-gradient-to-r from-purple-600 to-violet-600 text-white px-6 py-3 rounded-full font-semibold hover:from-purple-700 hover:to-violet-700 transition-all duration-300 transform hover:scale-105 shadow-lg"
            >
              Get Started
            </button>
          </div>
        </header> */}

        {/* Hero Section */}
        <section className="px-6 py-20">
          <div className="max-w-6xl mx-auto text-center">
            <div className="mb-8">
              <h1 className="text-6xl md:text-7xl font-bold text-white mb-6 leading-tight">
                Monetize Your
                <span className="bg-gradient-to-r from-purple-400 to-violet-400 bg-clip-text text-transparent block">
                  Digital Content
                </span>
              </h1>
              <p className="text-xl md:text-2xl text-gray-300 mb-12 max-w-3xl mx-auto leading-relaxed">
                Create, share, and earn from your digital content. Join the decentralized creator economy powered by blockchain technology.
              </p>
            </div>

            {/* CTA Buttons */}
            <div className="flex flex-col sm:flex-row gap-4 justify-center mb-16">
              <button
                onClick={handleLogin}
                className="bg-gradient-to-r from-purple-600 to-violet-600 text-white px-8 py-4 rounded-full font-semibold text-lg hover:from-purple-700 hover:to-violet-700 transition-all duration-300 transform hover:scale-105 shadow-2xl flex items-center justify-center gap-2"
              >
                Start Creating
                <ArrowRight className="w-5 h-5" />
              </button>
              <button
                onClick={handleLogin}
                className="bg-transparent border-2 border-purple-500 text-purple-400 px-8 py-4 rounded-full font-semibold text-lg hover:bg-purple-500 hover:text-white transition-all duration-300 transform hover:scale-105"
              >
                Connect Wallet
              </button>
            </div>

            {/* Features Grid */}
            <div className="grid md:grid-cols-3 gap-8 mb-20">
              <div className="bg-gray-800/50 backdrop-blur-sm rounded-2xl p-8 border border-purple-500/20 hover:border-purple-500/40 transition-all duration-300">
                <div className="bg-gradient-to-r from-purple-500 to-violet-500 w-12 h-12 rounded-xl flex items-center justify-center mb-6 mx-auto">
                  <Sparkles className="w-6 h-6 text-white" />
                </div>
                <h3 className="text-xl font-semibold text-white mb-4">Easy Creation</h3>
                <p className="text-gray-400">Upload any digital content and set your price. Simple, fast, and secure.</p>
              </div>

              <div className="bg-gray-800/50 backdrop-blur-sm rounded-2xl p-8 border border-purple-500/20 hover:border-purple-500/40 transition-all duration-300">
                <div className="bg-gradient-to-r from-purple-500 to-violet-500 w-12 h-12 rounded-xl flex items-center justify-center mb-6 mx-auto">
                  <DollarSign className="w-6 h-6 text-white" />
                </div>
                <h3 className="text-xl font-semibold text-white mb-4">Direct Earnings</h3>
                <p className="text-gray-400">Get paid instantly in cryptocurrency. No middlemen, no fees, just pure profit.</p>
              </div>

              <div className="bg-gray-800/50 backdrop-blur-sm rounded-2xl p-8 border border-purple-500/20 hover:border-purple-500/40 transition-all duration-300">
                <div className="bg-gradient-to-r from-purple-500 to-violet-500 w-12 h-12 rounded-xl flex items-center justify-center mb-6 mx-auto">
                  <Shield className="w-6 h-6 text-white" />
                </div>
                <h3 className="text-xl font-semibold text-white mb-4">Secure & Decentralized</h3>
                <p className="text-gray-400">Your content is stored on IPFS and protected by blockchain technology.</p>
              </div>
            </div>

            {/* Stats */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-8 mb-20">
              <div className="text-center">
                <div className="text-3xl md:text-4xl font-bold text-white mb-2">10K+</div>
                <div className="text-gray-400">Active Creators</div>
              </div>
              <div className="text-center">
                <div className="text-3xl md:text-4xl font-bold text-white mb-2">50K+</div>
                <div className="text-gray-400">Content Pieces</div>
              </div>
              <div className="text-center">
                <div className="text-3xl md:text-4xl font-bold text-white mb-2">$2M+</div>
                <div className="text-gray-400">Earnings</div>
              </div>
              <div className="text-center">
                <div className="text-3xl md:text-4xl font-bold text-white mb-2">99.9%</div>
                <div className="text-gray-400">Uptime</div>
              </div>
            </div>
          </div>
        </section>

        {/* Bottom CTA */}
        <section className="px-6 py-16">
          <div className="max-w-4xl mx-auto text-center">
            <div className="bg-gradient-to-r from-purple-600/20 to-violet-600/20 backdrop-blur-sm rounded-3xl p-12 border border-purple-500/30">
              <h2 className="text-3xl md:text-4xl font-bold text-white mb-6">
                Ready to Start Your Journey?
              </h2>
              <p className="text-gray-300 mb-8 text-lg">
                Join thousands of creators who are already earning from their digital content.
              </p>
              <button
                onClick={handleLogin}
                className="bg-gradient-to-r from-purple-600 to-violet-600 text-white px-10 py-4 rounded-full font-semibold text-xl hover:from-purple-700 hover:to-violet-700 transition-all duration-300 transform hover:scale-105 shadow-2xl"
              >
                Get Started Now
              </button>
            </div>
          </div>
        </section>
      </main>
    </div>
  )
}
