export type SocialLink = { label: string; url: string };

export type Profile = {
  name: string;
  title: string;
  headline: string;
  summary: string;
  about: string;
  location: string;
  email: string;
  secondary_email?: string;
  phone: string;
  photo: string | null;
  /** Description of the photo for screen readers (newer API). */
  photo_alt?: string;
  cv_file: string | null;
  available_for_work: boolean;
  socials: SocialLink[];
  updated_at?: string | null;
  /* Editable in the admin; optional so an older API or the bundled fallback still type-checks. */
  years_experience?: number | null;
  availability_text?: string;
  about_heading?: string;
  experience_intro?: string;
  projects_intro?: string;
  skills_intro?: string;
  contact_heading?: string;
  contact_intro?: string;
  meta_description?: string;
};

export type SkillGroup = { name: string; skills: string[] };

/** Matches Experience.EmploymentType on the backend. Empty until set in the admin. */
export type EmploymentType = "full_time" | "part_time" | "contract" | "internship" | "apprenticeship" | "";

export type Experience = {
  role: string;
  company: string;
  employment_type?: EmploymentType;
  start_date?: string | null;
  end_date?: string | null;
  location: string;
  period: string;
  is_current: boolean;
  summary: string;
  highlights: string[];
  technologies: string[];
};

export type ProjectStatus = "production" | "completed" | "in_progress";

/** A measurable result, shown as a big number with its context. */
export type ImpactMetric = { label: string; value: string; unit?: string; context?: string };

/** One screenshot in a case study's gallery. */
export type ProjectImage = { image: string; alt: string; caption?: string; width?: number | null; height?: number | null };

/** The stack grouped by layer; any layer can be empty. */
export type TechStack = { backend?: string[]; frontend?: string[]; data?: string[]; infra?: string[] };

export type Project = {
  title: string;
  slug: string;
  tagline: string;
  description: string;
  problem: string;
  approach: string;
  url: string;
  repo_url: string;
  cover_image: string | null;
  cover_image_alt?: string;
  status: ProjectStatus;
  status_label: string;
  stack: string[];
  featured: boolean;
  /* Case-study fields from the newer API; each section shows only when it has content. */
  role?: string;
  team_size?: number | null;
  duration?: string;
  challenges?: string;
  results?: string;
  next_steps?: string;
  tech_stack?: TechStack;
  metrics?: ImpactMetric[];
  architecture_diagram?: string | null;
  architecture_alt_text?: string;
  architecture_caption?: string;
  gallery?: ProjectImage[];
};

export type Lab = {
  title: string;
  /** From the newer API; otherwise derived from the title. */
  slug?: string;
  diagram_alt?: string;
  category: string;
  provider: string;
  summary: string;
  highlights: string[];
  services: string[];
  repo_url: string;
  diagram: string | null;
  completed: string;
};

export type Education = { degree: string; institution: string; period: string; coursework: string };

export type Certification = {
  name: string;
  issuer: string;
  year: string;
  credential_url: string;
  image: string | null;
  image_alt?: string;
  /* Bundled copy of the picture, used when the API's image can't be loaded. */
  fallback_image?: string | null;
};

export type Testimonial = {
  name: string;
  title: string;
  company?: string;
  relationship?: string;
  quote: string;
  photo?: string | null;
  photo_alt?: string;
  linkedin_url?: string;
};

export type Portfolio = {
  profile: Profile;
  skill_groups: SkillGroup[];
  experiences: Experience[];
  projects: Project[];
  /** Hands-on cloud labs; optional so an older API without them still works. */
  labs?: Lab[];
  education: Education[];
  certifications: Certification[];
  /** Published testimonials only; the section is hidden when there are none. */
  testimonials?: Testimonial[];
  /** Skills marked "core" in the admin, in order (newer API). */
  core_skills?: string[];
  /** Subjects offered in the contact form (managed in the admin). */
  contact_subjects?: string[];
};
