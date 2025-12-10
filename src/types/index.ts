export type ComicPanel = {
  id: string
  description: string
  dialogue: string
  imageUrl?: string
  isGenerating?: boolean
}

export type ComicProject = {
  id: string
  title: string
  storyOutline: string
  panels: ComicPanel[]
  createdAt: Date
}

export type GenerationStep = 'input' | 'generating' | 'preview'


