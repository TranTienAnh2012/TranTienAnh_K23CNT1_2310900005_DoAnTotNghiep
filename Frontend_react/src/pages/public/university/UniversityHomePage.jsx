import React from 'react';
import HeroSection from '../../../components/layouts/landing/university/HeroSection';
import AudienceBar from '../../../components/layouts/landing/university/AudienceBar';
import NewsSection from '../../../components/layouts/landing/university/NewsSection';
import EssentialInfoSection from '../../../components/layouts/landing/university/EssentialInfoSection';
import AcademicsSection from '../../../components/layouts/landing/university/AcademicsSection';
import ResearchSection from '../../../components/layouts/landing/university/ResearchSection';
import CampusLifeSection from '../../../components/layouts/landing/university/CampusLifeSection';
import TestimonialsSection from '../../../components/layouts/landing/university/TestimonialsSection';
import CommunitySection from '../../../components/layouts/landing/university/CommunitySection';

export default function UniversityHomePage() {
  return (
    <>
      <HeroSection />
      <AudienceBar />
      <NewsSection />
      <EssentialInfoSection />
      <AcademicsSection />
      <ResearchSection />
      <CampusLifeSection />
      <TestimonialsSection />
      <CommunitySection />
    </>
  );
}

