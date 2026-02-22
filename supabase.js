import { createClient } from '@supabase/supabase-js'

const SUPABASE_URL = 'https://nhydwfesgbjbldqgemfl.supabase.co'
const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im5oeWR3ZmVzZ2JqYmxkcWdlbWZsIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzE3NDcyMjksImV4cCI6MjA4NzMyMzIyOX0.RJEL4jzSYSWUpWU3wOLFOUV6zcwMEUU35plXNJiw5EY'

export const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY)
