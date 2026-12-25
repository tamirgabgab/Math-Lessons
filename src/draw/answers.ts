/** One result of a calculator: hidden until the teacher reveals it. */
export interface Answer {
  id: string;
  title: string;
  /** What to ask the student (paragraph source). */
  question?: string;
  /** Paragraph source, with $formulas$. */
  answer: string;
  /** false when a check didn't agree. */
  verified?: boolean;
}
