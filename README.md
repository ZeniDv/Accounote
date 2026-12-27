CPA Logbook is an offline-first study system and error-tracking logbook built for CPALE candidates (currently in active development). Instead of treating practice mistakes as disposable notes, it routes every captured problem through a structured loop—Capture → Understand → Practice → Improve—paired with spaced repetition and learning-gap tracking.  
​Key Capabilities
​Quick Capture & Taxonomy: Log problems, answers, explanations, and screenshots, tagged across the 6 CPALE subjects (FAR, AFAR, AUD, TAX, RFBT, MAS).  
​10-Question Concept Framework: Break down concepts systematically (What, Why, When, Determinants, How, Changes, Formula, Example, Scenario, Exam Check).  
​Spaced Repetition & Review Engine: Schedule reviews (e.g., 1d → 3d → 7d → 14d → 30d), self-rate recall, and surface weak topics or recurring error patterns.  
​Analytics & Exports: Track accuracy, subject performance, weekly velocity, and export reports/backups (JSON, ZIP, CSV, PDF planned).  
​Local-First Architecture: Designed for zero server latency and privacy-by-design using client-side storage (IndexedDB / LocalForage) and compressed attachments.  
​Planned Tech Stack
​Frontend: HTML5, CSS3 / Tailwind, TypeScript / JavaScript, Vite  
​Persistence & Processing: IndexedDB / local client storage, Web Workers, compression & ZIP backup/restore utilities  
​Project Status
​Work in progress. Architecture diagrams and schemas in this repo represent the target client-side data flow and may evolve as modules are implemented.
