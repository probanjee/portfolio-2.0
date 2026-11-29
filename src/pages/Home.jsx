import React from 'react';
import Hero from '../components/sections/Hero';
import SongPlayer from '../components/sections/SongPlayer';
import About from '../components/sections/About';
import Experience from '../components/sections/Experience';
import Projects from '../components/sections/Projects';
import Achievements from '../components/sections/Achievements';
import Skills from '../components/sections/Skills';
import EducationCertifications from '../components/sections/EducationCertifications';
import Certification from '../components/sections/Certification';
import Contact from '../components/sections/Contact';

export const Home = () => {
  return (
    <div className="w-full space-y-16 sm:space-y-24">
      {/* 1. Futuristic Hero & Floating Vinyl Audio Deck */}
      <div className="space-y-5 sm:space-y-7">
        <Hero />
        <SongPlayer />
      </div>

      {/* 2. Frosted Bio Story & Metrics Board */}
      <About />

      {/* 3. Industry Engagement & Internship Timelines */}
      <Experience />

      {/* 4. Distributed Core Repositories Grid */}
      <Projects />

      {/* 4.5 Developer Achievements & Activity Log */}
      <Achievements />

      {/* 5. low-level and high-level Skills Matrix */}
      <Skills />

      {/* 6. Academic Milestones Timeline */}
      <EducationCertifications />

      {/* 7. Verified Certification Credentials */}
      <Certification />

      {/* 8. Comms Telemetry Gateway Form Section */}
      <Contact />
    </div>
  );
};

export default Home;
