'use client';

import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import Image from 'next/image';
import { MatrixRain } from '@/components/MatrixRain';

export function HomePage() {
  const router = useRouter();

  const handleGetStarted = () => {
    router.push('/projects');
  };

  return (
    <>
      <div className="min-h-screen flex flex-col items-center justify-start pt-28">
        <MatrixRain />

        <div className="max-w-4xl mx-auto px-4 py-12 text-center flex flex-col items-center space-y-8 bg-card backdrop-blur-sm rounded-xl border border-border/20 shadow-2xl">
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
                  Minimal
                </span>
              </div>
            </div>

            <p className="text-xl text-primary mb-12">Project Management & Sandbox Runtime</p>
          </div>

          <div className="flex gap-8 justify-center">
            <Button
              size="lg"
              onClick={handleGetStarted}
              className="w-48"
            >
              Go to Projects
            </Button>
          </div>
        </div>
      </div>
    </>
  );
}
