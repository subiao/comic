'use client'

import { useState } from 'react'
import { FileText, Wand2 } from 'lucide-react'

interface StoryInputProps {
  onSubmit: (storyOutline: string, title: string) => void
}

export function StoryInput({ onSubmit }: StoryInputProps) {
  const [title, setTitle] = useState('')
  const [storyOutline, setStoryOutline] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!title.trim() || !storyOutline.trim()) return

    setIsSubmitting(true)
    try {
      await onSubmit(storyOutline, title)
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <div className="card">
      <div className="flex items-center gap-2 mb-6">
        <FileText className="w-6 h-6 text-blue-500" />
        <h2 className="text-2xl font-semibold">输入故事大纲</h2>
      </div>

      <form onSubmit={handleSubmit} className="space-y-6">
        <div>
          <label htmlFor="title" className="block text-sm font-medium text-gray-700 mb-2">
            漫画标题
          </label>
          <input
            type="text"
            id="title"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="input"
            placeholder="输入你的漫画标题..."
            required
          />
        </div>

        <div>
          <label htmlFor="story" className="block text-sm font-medium text-gray-700 mb-2">
            故事大纲
          </label>
          <textarea
            id="story"
            value={storyOutline}
            onChange={(e) => setStoryOutline(e.target.value)}
            className="input h-64 resize-none"
            placeholder="请详细描述你的故事大纲，包括：
• 故事背景和设定
• 主要角色介绍
• 剧情发展脉络
• 关键情节转折
• 结局走向

例如：
在一个现代都市中，少年小明发现了神秘的魔法书。从此他开始学习魔法，并卷入了一场拯救城市的冒险..."
            required
          />
          <p className="text-sm text-gray-500 mt-2">
            建议详细描述故事，AI会根据你的描述生成10-15个精美分镜
          </p>
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={isSubmitting || !title.trim() || !storyOutline.trim()}
            className="btn disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2"
          >
            {isSubmitting ? (
              <>
                <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                生成中...
              </>
            ) : (
              <>
                <Wand2 className="w-4 h-4" />
                开始生成漫画
              </>
            )}
          </button>
        </div>
      </form>
    </div>
  )
}


