'use client'

import { useState } from 'react'
import { generateComicScript, generateComicPanel } from '@/lib/ai-service'
import type { PanelScript } from '@/lib/ai-service'
import { StoryInput } from './StoryInput'
import { ComicPreview } from './ComicPreview'
import { GenerationProgress } from './GenerationProgress'

type ComicPanel = {
  id: string
  description: string
  dialogue: string
  imageUrl?: string
  isGenerating?: boolean
}

type ComicProject = {
  id: string
  title: string
  storyOutline: string
  panels: ComicPanel[]
  createdAt: Date
}

export function ComicGenerator() {
  const [currentProject, setCurrentProject] = useState<ComicProject | null>(null)
  const [isGenerating, setIsGenerating] = useState(false)
  const [currentStep, setCurrentStep] = useState<'input' | 'generating' | 'preview'>('input')

  const handleStorySubmit = async (storyOutline: string, title: string) => {
    setCurrentStep('generating')
    setIsGenerating(true)

    // 创建新项目
    const newProject: ComicProject = {
      id: Date.now().toString(),
      title,
      storyOutline,
      panels: [],
      createdAt: new Date()
    }

    setCurrentProject(newProject)

    try {
      // 调用AI生成分镜脚本和图像
      const panels = await handleGenerateComicPanels(storyOutline)

      // 更新项目分镜
      setCurrentProject(prev => prev ? {
        ...prev,
        panels
      } : null)

      setCurrentStep('preview')
    } catch (error) {
      console.error('生成分镜失败:', error)
      // TODO: 显示错误信息
    } finally {
      setIsGenerating(false)
    }
  }

  const handleGenerateComicPanels = async (storyOutline: string): Promise<ComicPanel[]> => {
    try {
      // 第1步：生成脚本
      console.log('[前端] 开始生成脚本...')
      const scripts = await generateComicScript(storyOutline)
      
      if (!scripts || scripts.length === 0) {
        throw new Error('脚本生成失败')
      }

      console.log(`[前端] 脚本生成完成，共 ${scripts.length} 个分镜`)

      // 第2步：创建初始分镜（只有脚本，没有图片）
      const panels: ComicPanel[] = scripts.map((script, index) => ({
        id: `panel-${index}`,
        description: script.description,
        dialogue: script.dialogue,
        isGenerating: true
      }))

      // 立即更新状态，显示所有分镜的脚本
      setCurrentProject(prev => prev ? { ...prev, panels: [...panels] } : null)

      // 第3步：逐个生成图片，实时更新进度
      for (let i = 0; i < panels.length; i++) {
        try {
          console.log(`[前端] 开始生成第 ${i + 1}/${panels.length} 个图像...`)
          const imageUrl = await generateComicPanel(scripts[i])
          panels[i].imageUrl = imageUrl
          panels[i].isGenerating = false
          
          console.log(`[前端] 第 ${i + 1} 个图像生成完成`)
          
          // 实时更新进度 - 创建新数组触发React更新
          setCurrentProject(prev => prev ? { 
            ...prev, 
            panels: [...panels] 
          } : null)
        } catch (error) {
          console.error(`[前端] 生成分镜 ${i + 1} 失败:`, error)
          panels[i].isGenerating = false
          panels[i].imageUrl = undefined
          
          // 即使失败也要更新状态
          setCurrentProject(prev => prev ? { 
            ...prev, 
            panels: [...panels] 
          } : null)
        }
      }

      return panels
    } catch (error) {
      console.error('[前端] AI生成失败，切换到演示模式:', error)
      // 演示模式
      const panelCount = 4
      const panels: ComicPanel[] = []
      for (let i = 0; i < panelCount; i++) {
        const text = `Panel ${i + 1}`
        const svg = `<svg width=\"400\" height=\"300\" xmlns=\"http://www.w3.org/2000/svg\"><rect width=\"100%\" height=\"100%\" fill=\"#e2e8f0\"/><text x=\"50%\" y=\"50%\" font-family=\"Arial\" font-size=\"24\" fill=\"#64748b\" text-anchor=\"middle\" dy=\".3em\">${text}</text></svg>`
        const imageUrl = `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(svg)}`

        panels.push({
          id: `panel-${i}`,
          description: `第${i + 1}幕：系统检测到AI服务暂时不可用，正在使用演示模式。请检查API Key配置。`,
          dialogue: `演示对话 ${i + 1}`,
          isGenerating: false,
          imageUrl: imageUrl
        })
      }
      return panels
    }
  }

  const handleRegeneratePanel = async (panelId: string) => {
    if (!currentProject) return

    const panel = currentProject.panels.find(p => p.id === panelId)
    if (!panel) return

    setCurrentProject(prev => prev ? {
      ...prev,
      panels: prev.panels.map(panel =>
        panel.id === panelId
          ? { ...panel, isGenerating: true }
          : panel
      )
    } : null)

    try {
      // 重新生成图片
      const panelScript: PanelScript = {
        description: panel.description,
        dialogue: panel.dialogue,
        visualElements: [] // 可以从描述中提取
      }

      const newImageUrl = await generateComicPanel(panelScript)

      setCurrentProject(prev => prev ? {
        ...prev,
        panels: prev.panels.map(panel =>
          panel.id === panelId
            ? { ...panel, isGenerating: false, imageUrl: newImageUrl }
            : panel
        )
      } : null)
    } catch (error) {
      console.error('重新生成分镜失败:', error)
      // 恢复原有状态
      setCurrentProject(prev => prev ? {
        ...prev,
        panels: prev.panels.map(panel =>
          panel.id === panelId
            ? { ...panel, isGenerating: false }
            : panel
        )
      } : null)
    }
  }

  return (
    <div className="max-w-6xl mx-auto">
      {currentStep === 'input' && (
        <StoryInput onSubmit={handleStorySubmit} />
      )}

      {currentStep === 'generating' && (
        <GenerationProgress
          isGenerating={isGenerating}
          panels={currentProject?.panels || []}
        />
      )}

      {currentStep === 'preview' && currentProject && (
        <ComicPreview
          project={currentProject}
          onRegeneratePanel={handleRegeneratePanel}
        />
      )}
    </div>
  )
}