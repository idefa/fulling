'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useRouter } from 'next/navigation';

import { MatrixRain } from '@/components/MatrixRain';
import { Button } from '@/components/ui/button';

export function HomePage() {
  const router = useRouter();

  const handleGetStarted = () => {
    router.push('/projects');
  };

  return (
    <>
      {/* Base marketing page - always visible */}
      <div className="min-h-screen flex flex-col items-center justify-start pt-28">
        {/* Matrix Background Effect */}
        <MatrixRain />

        <div className="max-w-4xl mx-auto px-4 py-12 text-center flex flex-col items-center space-y-8 bg-card backdrop-blur-sm rounded-xl border border-border/20 shadow-2xl">

          {/* Hero Section: Logo and Title */}
          <div className="flex flex-col items-center justify-center gap-4">
            <div className="flex items-center justify-center gap-4 md:gap-6">
              <Image
                src="/icon-transparent.svg"
                alt="Fulling Logo"
                width={80}
                height={80}
                className="w-16 h-16 md:w-20 md:h-20"
              />
              <div className="relative">
                <h1 className="md:text-6xl lg:text-8xl font-bold bg-linear-to-r from-foreground to-muted-foreground bg-clip-text leading-normal text-transparent">
                  Fulling
                </h1>
                <span className="absolute top-2 -right-10 md:-right-14 text-blue-500 border border-blue-500 rounded px-1.5 py-0.5 text-xs md:text-sm font-medium tracking-wide">
                  Beta
                </span>
              </div>
            </div>

            {/* Subtitle and Description */}
            <p className="text-xl text-primary mb-12">AI-Powered Full-Stack Development Platform</p>
            <p className="text-lg text-foreground/80 mb-8 max-w-2xl mx-auto">
              Create, develop, and deploy production-ready web applications using natural language.
              Powered by <span className="text-brand-claude bg-brand-claude/10 px-1 py-0.5 rounded-md font-mono">Claude Code</span> in isolated sandbox environments.
            </p>
          </div>

          {/* Divider with VS Code styling */}
          <div className="w-32 h-1 bg-secondary rounded-full"></div>

          <div className="flex gap-8 justify-center">
            <Button
              size="lg"
              onClick={handleGetStarted}
              className="w-48"
            >
              Get Started
            </Button>
            <Link href="https://github.com/FullAgent/fulling" target="_blank" rel="noopener">
              <Button
                size="lg"
                variant="secondary"
                title="Learn more about FullStack Agent"
                className="w-48"
              >
                Learn More
              </Button>
            </Link>
          </div>
        </div>
      </div>
    </>
  );
}
