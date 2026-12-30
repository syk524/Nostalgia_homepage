export type Role = 'viewer' | 'editor' | 'admin'

export type Profile = {
  id: string
  username: string
  display_name: string | null
  user_icon_url: string | null
  bio: string | null
  role: Role
  theme: string
  created_at: string
  updated_at: string
}

export type PostImage = {
  id: string
  post_id: string
  image_url: string
  // A pre-shrunk (640px wide) copy of image_url, generated client-side at
  // upload time (see uploadImages in lib/upload.ts) — the gallery grid
  // (gallery-grid.tsx) renders this directly, unoptimized, instead of
  // asking Vercel's Image Optimization to resize the full image down for
  // every distinct viewport width it sees, which was burning through the
  // free plan's monthly transformation quota. Null for any image
  // uploaded before this existed, or if the thumbnail failed to
  // generate/upload — the grid falls back to image_url in that case.
  thumbnail_url: string | null
  position: number
  focal_x: number
  focal_y: number
  created_at: string
}

export type Category = {
  id: string
  name: string
  sort_order: number
  created_at: string
}

export type ArchiveLink = {
  id: string
  title: string
  url: string
  position: number
  created_at: string
}

export type TrpgSession = {
  id: string
  slug: string
  title: string
  date_range: string | null
  description: string | null
  body: string
  cover_url: string | null
  background_url: string | null
  background_blur: number
  particle_effect: string | null
  particle_color: string | null
  icon_color: string
  created_by: string | null
  created_at: string
  updated_at: string
}

export type PostType = 'image' | 'novel'

export type Post = {
  id: string
  author_id: string
  category_id: string
  title: string
  body: string
  is_edited: boolean
  position: number
  post_type: PostType
  created_at: string
  updated_at: string
  author?: Profile
  images?: PostImage[]
  pages?: PostPage[]
  category?: Category
}

// One page of a "novel" post — an image post's equivalent unit is a
// PostImage; a novel post's is this. Optional image (a page can be text-
// only) + a body paragraph, ordered by position exactly like PostImage,
// and saved the same wholesale-delete-then-reinsert way (see updatePost
// in src/lib/actions/gallery.ts).
export type PostPage = {
  id: string
  post_id: string
  position: number
  image_url: string | null
  // A pre-shrunk copy of image_url — same meaning and same reason as
  // PostImage's own thumbnail_url field above.
  thumbnail_url: string | null
  image_credit: string | null
  // Only meaningful alongside image_url — is_thumbnail marks which one
  // page's image the gallery grid should use (see gallery-grid.tsx),
  // since a novel can have several pages with images but only one grid
  // thumbnail; focal_x/focal_y are that same page's own crop framing,
  // same meaning as PostImage's own fields below.
  is_thumbnail: boolean
  focal_x: number
  focal_y: number
  body: string
  created_at: string
}

export type DescriptionSection = {
  id: string
  profile_character_id: string
  position: number
  title: string | null
  title_color: string
  title_font: string
  description: string
  text_color: string
  created_at: string
  updated_at: string
}

// A character's full presentation within one profile — identity (name,
// avatar) and caption content both live here now: nothing is shared
// across a pair's profiles, since two "eras" of the same pair carry
// entirely independent input.
export type ProfileCharacter = {
  id: string
  profile_id: string
  slot: 1 | 2
  name: string
  name_color: string
  name_font: string
  name_underline_color: string
  profile_image_url: string | null
  catchphrase: string | null
  catchphrase_color: string
  catchphrase_font: string
  quote: string | null
  quote_color: string
  quote_font: string
  keyword_1: string | null
  keyword_2: string | null
  keyword_3: string | null
  keyword_font: string
  keyword_color: string
  description_color: string
  caption_shadow_color: string
  caption_shadow_strength: number
  caption_offset_y: number
  age: string | null
  height: string | null
  weight: string | null
  job: string | null
  stats_color: string
  stats_font: string
  description_divider_url: string | null
  caption_image_url: string | null
  caption_image_position: 'top' | 'bottom'
  caption_image_size: number
  created_at: string
  updated_at: string
  description_sections?: DescriptionSection[]
}

export type TimelineEntry = {
  id: string
  profile_id: string
  position: number
  subtitle: string | null
  subtitle_color: string
  title: string | null
  title_color: string
  description: string | null
  char1_thought: string | null
  char2_thought: string | null
  image_url: string | null
  created_at: string
  updated_at: string
}

export type PageType = 'template' | 'custom_html'

// One variant of a pair (e.g. a different era's photoshoot) — a fully
// self-contained page: its own title/link/icon color, its own two
// characters, its own timeline. Exactly one profile per pair has
// is_primary true; its pair_image_url (or, if set, thumbnail_image_url —
// an optional separate image just for this) is the pair's grid
// thumbnail, and it's the only page_type a primary profile may be.
export type PairProfile = {
  id: string
  pair_id: string
  profile_slug: string
  title: string
  profile_title: string
  title_font: string
  title_color: string
  title_size: number
  icon_color: string
  link_text: string | null
  link_url: string | null
  link_font: string
  link_color: string
  has_music: boolean
  is_primary: boolean
  page_type: PageType
  custom_html_url: string | null
  pair_image_url: string | null
  thumbnail_image_url: string | null
  character_backdrop_url: string | null
  illustration_source: string | null
  illustration_source_font: string
  illustration_source_color: string
  world: string | null
  swap_thumbnail_names: boolean
  background_url: string | null
  background_blur: number
  background_overlay_color: string
  background_overlay_opacity: number
  particle_effect: string | null
  particle_color: string | null
  timeline_subtitle_font: string
  timeline_title_font: string
  timeline_text_color: string
  timeline_dot_color: string
  timeline_line_color: string
  timeline_shadow: boolean
  position: number
  created_at: string
  updated_at: string
  profile_characters?: ProfileCharacter[]
  timeline_entries?: TimelineEntry[]
}

// A bare grouping shell — just enough to hang a slug (the primary
// profile's URL) and a set of profiles off of. No content of its own.
export type CharacterPair = {
  id: string
  slug: string
  created_by: string
  created_at: string
  updated_at: string
  pair_profiles?: PairProfile[]
}

// One image in the shared, editor/admin-managed sticker library. Any
// editor/admin can drag a copy of it onto their own home page background.
export type StickerGalleryImage = {
  id: string
  image_url: string
  storage_path: string
  created_by: string
  created_at: string
}

// Where one editor/admin has placed one gallery sticker on their own
// background — per-account, not shared, so two editors' arrangements
// never collide.
export type UserBackgroundSticker = {
  id: string
  user_id: string
  gallery_id: string
  pos_x: number
  pos_y: number
  scale: number
  rotation: number
  z: number
  created_at: string
  updated_at: string
  gallery?: StickerGalleryImage
}

// One tile on the shared Archive > Memo grid — text plus an optional
// attached image. Shared across every editor/admin (unlike
// UserBackgroundSticker's per-account placements). position is a manual
// drag-to-reorder order within the grid, independent of created_at.
export type Memo = {
  id: string
  author_id: string
  content: string
  image_url: string | null
  storage_path: string | null
  position: number
  created_at: string
  updated_at: string
}

// One line of dialogue within an RpPost's own conversation log — not a
// separate table (see 097's own migration comment): a whole log is
// authored/imported as one unit, so it's stored as a plain array on the
// post row rather than normalized rows queried independently. html, not
// plain text — the imported source log has a couple of messages with an
// inline image alongside the dialogue text.
//
// type: 'divider' is the one exception — a section title inline in the
// array (name holds the title text, the other fields unused) rather than
// a real line of dialogue, for a single post that's actually more than
// one separate scene back to back (reported directly: "2차" combining
// "협회" and "비" as two titled sections instead of two separate posts,
// the way "0차"/"1차" were split apart instead).
export type RpMessage = {
  type?: 'divider'
  name: string
  handle: string
  avatar_url: string
  html: string
}

// One archived RP conversation log (Archive > RP) — editor/admin
// authored/imported, shared across every editor/admin like Memo, not
// per-account.
export type RpPost = {
  id: string
  title: string
  slug: string
  messages: RpMessage[]
  cover_url: string | null
  author_id: string
  created_at: string
  updated_at: string
}

export type EventVisibility = 'public' | 'members' | 'private'

export type CalendarEvent = {
  id: string
  event_date: string
  title: string
  dot_color: string
  visibility: EventVisibility
  created_by: string
  created_at: string
  updated_at: string
}

export type DayCounter = {
  id: string
  photo_url: string | null
  photo_path: string | null
  text_color: string
  font: string
  updated_at: string
}

export type TrackSource = 'youtube' | 'upload'

export type PlaylistTrack = {
  id: string
  added_by: string | null
  source: TrackSource
  title: string
  artist: string
  source_ref: string
  duration_seconds: number | null
  position: number
  created_at: string
}

export type Database = {
  public: {
    Tables: {
      profiles: {
        Row: Profile
        Insert: Omit<Profile, 'created_at' | 'updated_at' | 'role'> & { role?: Role }
        Update: Partial<Omit<Profile, 'id' | 'created_at' | 'updated_at'>>
        Relationships: []
      }
      posts: {
        Row: Post
        Insert: Omit<Post, 'id' | 'is_edited' | 'position' | 'created_at' | 'updated_at' | 'author' | 'images' | 'pages' | 'category'>
        Update: Partial<Pick<Post, 'title' | 'body' | 'is_edited' | 'category_id' | 'position' | 'post_type'>>
        Relationships: []
      }
      post_images: {
        Row: PostImage
        Insert: Omit<PostImage, 'id' | 'created_at'>
        Update: Partial<Pick<PostImage, 'image_url' | 'thumbnail_url' | 'position' | 'focal_x' | 'focal_y'>>
        Relationships: []
      }
      post_pages: {
        Row: PostPage
        Insert: Omit<PostPage, 'id' | 'created_at'>
        Update: Partial<Pick<PostPage, 'position' | 'image_url' | 'thumbnail_url' | 'image_credit' | 'is_thumbnail' | 'focal_x' | 'focal_y' | 'body'>>
        Relationships: []
      }
      categories: {
        Row: Category
        Insert: Omit<Category, 'id' | 'created_at' | 'sort_order'>
        Update: Partial<Pick<Category, 'name'>>
        Relationships: []
      }
      trpg_sessions: {
        Row: TrpgSession
        Insert: Omit<TrpgSession, 'id' | 'created_at' | 'updated_at'>
        Update: Partial<Pick<TrpgSession, 'title' | 'slug' | 'date_range' | 'description' | 'body' | 'cover_url' | 'background_url' | 'background_blur' | 'particle_effect' | 'particle_color' | 'icon_color'>>
        Relationships: []
      }
      archive_links: {
        Row: ArchiveLink
        // position has a DB default (0) but createLink always computes and
        // passes its own value explicitly (see that action's own
        // comment), so it stays in the Insert shape rather than being
        // omitted like id/created_at — matches post_images' own Insert
        // type above for the same reason.
        Insert: Omit<ArchiveLink, 'id' | 'created_at'>
        Update: Partial<Pick<ArchiveLink, 'title' | 'url' | 'position'>>
        Relationships: []
      }
      playlist_tracks: {
        Row: PlaylistTrack
        Insert: Omit<PlaylistTrack, 'id' | 'created_at'>
        Update: Partial<Pick<PlaylistTrack, 'title' | 'artist' | 'duration_seconds' | 'position'>>
        Relationships: []
      }
      character_pairs: {
        Row: Omit<CharacterPair, 'pair_profiles'>
        Insert: Omit<CharacterPair, 'id' | 'created_at' | 'updated_at' | 'pair_profiles'>
        Update: Partial<Pick<CharacterPair, 'slug'>>
        Relationships: []
      }
      pair_profiles: {
        Row: Omit<PairProfile, 'profile_characters' | 'timeline_entries'>
        Insert: Omit<PairProfile, 'id' | 'created_at' | 'updated_at' | 'profile_characters' | 'timeline_entries'>
        Update: Partial<Pick<PairProfile, 'profile_slug' | 'title' | 'profile_title' | 'title_font' | 'title_color' | 'title_size' | 'icon_color' | 'link_text' | 'link_url' | 'link_font' | 'link_color' | 'has_music' | 'is_primary' | 'page_type' | 'custom_html_url' | 'pair_image_url' | 'thumbnail_image_url' | 'character_backdrop_url' | 'illustration_source' | 'illustration_source_font' | 'illustration_source_color' | 'world' | 'swap_thumbnail_names' | 'background_url' | 'background_blur' | 'background_overlay_color' | 'background_overlay_opacity' | 'particle_effect' | 'particle_color' | 'timeline_subtitle_font' | 'timeline_title_font' | 'timeline_text_color' | 'timeline_dot_color' | 'timeline_line_color' | 'timeline_shadow' | 'position'>>
        Relationships: []
      }
      profile_characters: {
        Row: Omit<ProfileCharacter, 'description_sections'>
        Insert: Omit<ProfileCharacter, 'id' | 'created_at' | 'updated_at' | 'description_sections'>
        Update: Partial<Pick<ProfileCharacter, 'name' | 'name_color' | 'name_font' | 'name_underline_color' | 'profile_image_url' | 'catchphrase' | 'catchphrase_color' | 'catchphrase_font' | 'quote' | 'quote_color' | 'quote_font' | 'keyword_1' | 'keyword_2' | 'keyword_3' | 'keyword_font' | 'keyword_color' | 'description_color' | 'caption_shadow_color' | 'caption_shadow_strength' | 'caption_offset_y' | 'age' | 'height' | 'weight' | 'job' | 'stats_color' | 'stats_font' | 'description_divider_url' | 'caption_image_url' | 'caption_image_position' | 'caption_image_size'>>
        Relationships: []
      }
      description_sections: {
        Row: DescriptionSection
        Insert: Omit<DescriptionSection, 'id' | 'created_at' | 'updated_at'>
        Update: Partial<Pick<DescriptionSection, 'position' | 'title' | 'title_color' | 'title_font' | 'description' | 'text_color'>>
        Relationships: []
      }
      timeline_entries: {
        Row: TimelineEntry
        Insert: Omit<TimelineEntry, 'id' | 'created_at' | 'updated_at'>
        Update: Partial<Pick<TimelineEntry, 'position' | 'subtitle' | 'subtitle_color' | 'title' | 'title_color' | 'description' | 'char1_thought' | 'char2_thought' | 'image_url'>>
        Relationships: []
      }
      sticker_gallery: {
        Row: StickerGalleryImage
        Insert: Omit<StickerGalleryImage, 'id' | 'created_at'>
        Update: never
        Relationships: []
      }
      user_background_stickers: {
        Row: Omit<UserBackgroundSticker, 'gallery'>
        Insert: Omit<UserBackgroundSticker, 'id' | 'created_at' | 'updated_at' | 'gallery'>
        Update: Partial<Pick<UserBackgroundSticker, 'pos_x' | 'pos_y' | 'scale' | 'rotation' | 'z'>>
        Relationships: []
      }
      memos: {
        Row: Memo
        Insert: Omit<Memo, 'id' | 'created_at' | 'updated_at'>
        Update: Partial<Pick<Memo, 'content' | 'image_url' | 'storage_path' | 'position'>>
        Relationships: []
      }
      rp_posts: {
        Row: RpPost
        Insert: Omit<RpPost, 'id' | 'created_at' | 'updated_at'>
        Update: Partial<Pick<RpPost, 'title' | 'messages' | 'cover_url'>>
        Relationships: []
      }
      calendar_events: {
        Row: CalendarEvent
        Insert: Omit<CalendarEvent, 'id' | 'created_at' | 'updated_at'>
        Update: never
        Relationships: []
      }
      day_counter: {
        Row: DayCounter
        Insert: Omit<DayCounter, 'id' | 'updated_at'>
        Update: Partial<Pick<DayCounter, 'photo_url' | 'photo_path' | 'text_color' | 'font'>>
        Relationships: []
      }
    }
    Views: Record<string, never>
    Functions: {
      // Security-definer RPC (migration 052) — returns the /profile
      // grid's summary shape regardless of auth state, since the
      // underlying pair_profiles/profile_characters tables are locked
      // to signed-in reads. Callers cast the result themselves (see
      // profile/page.tsx), so this stays loosely typed on purpose.
      get_public_pair_grid: {
        Args: Record<string, never>
        Returns: Record<string, unknown>[]
      }
      // Transactional wholesale-replace RPC (migration 076) — see that
      // migration and saveProfiles' own comment in lib/actions/characters.ts
      // for why this exists instead of a sequence of separate insert/delete
      // calls. p_profiles is the exact row-shaped payload saveProfiles
      // builds; loosely typed here since its real shape only matters to
      // that one caller.
      save_pair_profiles: {
        Args: { p_pair_id: string; p_profiles: unknown }
        Returns: undefined
      }
    }
  }
}
