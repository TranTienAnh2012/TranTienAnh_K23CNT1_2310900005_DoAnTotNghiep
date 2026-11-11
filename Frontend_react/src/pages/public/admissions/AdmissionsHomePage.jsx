import React from 'react';
import AdmissionsHero from '../../../components/layouts/landing/admissions/AdmissionsHero';
import WhyNtuSection from '../../../components/layouts/landing/admissions/WhyNtuSection';
import AdmissionMethodsSection from '../../../components/layouts/landing/admissions/AdmissionMethodsSection';
import MajorsSection from '../../../components/layouts/landing/admissions/MajorsSection';
import ExperienceSection from '../../../components/layouts/landing/admissions/ExperienceSection';
import CampusLifeSection from '../../../components/layouts/landing/admissions/CampusLifeSection';
import AdmissionFaqSection from '../../../components/layouts/landing/admissions/AdmissionFaqSection';
import ConsultationFormSection from '../../../components/layouts/landing/admissions/ConsultationFormSection';

export default function AdmissionsHomePage() {
  return (
    <>
      <AdmissionsHero />
      <WhyNtuSection />
      <AdmissionMethodsSection />
      <MajorsSection />
      <ExperienceSection />
      <CampusLifeSection />
      <AdmissionFaqSection />
      <ConsultationFormSection />
    </>
  );
}

