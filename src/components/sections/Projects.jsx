import React from 'react';
import { motion } from 'framer-motion';
import { portfolioData } from '../../data/portfolioData';
import ProjectCard from '../projects/ProjectCard';

export const Projects = () => {
  const { projects } = portfolioData;

  return (
    <section id="projects" className="scroll-mt-24 py-16 sm:py-24 relative overflow-hidden">
      <div className="space-y-12">
        
        {/* SECTION HEADER */}
        <div className="space-y-2.5">
          <motion.h2 
            initial={{ opacity: 0, x: -12 }}
            whileInView={{ opacity: 1, x: 0 }}
            viewport={{ once: true }}
            className="text-xs font-mono text-[#087F79] dark:text-[#55D6C8] uppercase tracking-widest font-semibold"
          >
            &gt;_ Core Repositories
          </motion.h2>
          <motion.h3 
            initial={{ opacity: 0, y: 12 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ delay: 0.08 }}
            className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[#17202B] dark:text-[#F4F6F8]"
          >
            Featured Security &amp; System Pipelines
          </motion.h3>
        </div>

        {/* PROJECTS RESPONSIVE GRID */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 sm:gap-8 pointer-events-auto">
          {projects.map((proj, idx) => {
            const isFeatured = proj.id === 'honeypot-system' || proj.id === 'sqlsense';
            const isOddTrailingCard = projects.length % 2 === 1 && idx === projects.length - 1;
            return (
              <motion.div
                initial={{ opacity: 0, y: 30 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, margin: "-100px" }}
                transition={{ duration: 0.5, delay: idx * 0.1 }}
                key={proj.id}
                className={`h-full ${isOddTrailingCard ? 'md:col-span-2 md:w-[calc(50%-1rem)] md:mx-auto' : ''}`}
              >
                <ProjectCard project={proj} isFeatured={isFeatured} />
              </motion.div>
            );
          })}
        </div>

      </div>
    </section>
  );
};

export default Projects;
