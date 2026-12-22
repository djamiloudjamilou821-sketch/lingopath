export type ExerciseType = "multiple_choice" | "word_bank" | "fill_in_the_blank";

export type FriendshipStatus = "pending" | "accepted" | "declined";

export interface Course {
  id: string;
  code: string;
  name: string;
  flag_emoji: string;
  description: string;
}

export interface Profile {
  id: string;
  username: string;
  avatar_url: string | null;
  total_xp: number;
  current_streak: number;
  longest_streak: number;
  hearts: number;
  last_active_date: string | null;
  active_course_id: string | null;
  created_at?: string;
  updated_at?: string;
}

export interface Unit {
  id: string;
  course_id: string;
  order_index: number;
  title: string;
  description: string;
}

export interface Lesson {
  id: string;
  unit_id: string;
  order_index: number;
  title: string;
  xp_reward: number;
}

export interface Exercise {
  id: string;
  lesson_id: string;
  order_index: number;
  type: ExerciseType;
  prompt: string;
  correct_answer: string;
  options_json: string[];
  translation_hint: string | null;
  audio_text: string;
}

export interface UserProgress {
  id: string;
  user_id: string;
  lesson_id: string;
  completed_at: string;
  score_percent: number;
}

export interface UnitWithLessons extends Unit {
  lessons: Lesson[];
}

export interface LessonPack extends Lesson {
  unit_title: string;
  course_id: string;
  course_code: string;
  course_name: string;
  exercises: Exercise[];
}

export interface OfflineCoursePack {
  course: Course;
  units: UnitWithLessons[];
  exercisesByLesson: Record<string, Exercise[]>;
  downloadedAt: string;
}

export interface OfflineSyncEvent {
  client_event_id: string;
  type: "lesson_complete";
  lesson_id: string;
  course_id: string;
  xp_earned: number;
  score_percent: number;
  hearts_lost: number;
  completed_at: string;
}

export interface DailyQuest {
  id: string;
  code: string;
  title: string;
  description: string;
  metric: "xp" | "lessons" | "perfect_lessons";
  target_value: number;
  xp_bonus: number;
}

export interface DailyQuestWithProgress extends DailyQuest {
  current_value: number;
  completed: boolean;
  claimed: boolean;
}

export interface LeaderboardEntry {
  user_id: string;
  username: string;
  avatar_url: string | null;
  current_streak: number;
  total_xp: number;
  weekly_xp: number;
}

export interface FriendshipRow {
  id: string;
  requester_id: string;
  addressee_id: string;
  status: FriendshipStatus;
  created_at: string;
  other_profile: {
    id: string;
    username: string;
    avatar_url: string | null;
    total_xp: number;
    current_streak: number;
  };
  direction: "incoming" | "outgoing";
}
