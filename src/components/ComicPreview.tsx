'use client'

import { useState } from 'react'
import { RefreshCw, Download, ArrowLeft } from 'lucide-react'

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

interface ComicPreviewProps {
  project: ComicProject
  onRegeneratePanel: (panelId: string) => void
}

export function ComicPreview({ project, onRegeneratePanel }: ComicPreviewProps) {
  const [isExporting, setIsExporting] = useState(false)

  const handleExport = async () => {
    setIsExporting(true)
    try {
      const { exportComicToPDF } = await import('@/lib/export-service')
      await exportComicToPDF(project)
      alert('PDF导出成功！')
    } catch (error) {
      console.error('导出失败:', error)
      alert('导出失败，请稍后重试')
    } finally {
      setIsExporting(false)
    }
  }

  const handleBack = () => {
    // TODO: 返回到输入界面
    window.location.reload()
  }

  return (
    <div className="space-y-6">
      {/* 头部操作栏 */}
      <div className="flex items-center justify-between">
        <button
          onClick={handleBack}
          className="flex items-center gap-2 text-gray-600 hover:text-gray-900 transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          返回编辑
        </button>

        <div className="flex items-center gap-4">
          <h1 className="text-2xl font-bold">{project.title}</h1>
          <button
            onClick={handleExport}
            disabled={isExporting}
            className="btn flex items-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {isExporting ? (
              <>
                <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                导出中...
              </>
            ) : (
              <>
                <Download className="w-4 h-4" />
                导出漫画
              </>
            )}
          </button>
        </div>
      </div>

      {/* 漫画网格预览 */}
      <div className="card">
        <h2 className="text-xl font-semibold mb-4">漫画分镜预览</h2>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {project.panels.map((panel, index) => (
            <div key={panel.id} className="space-y-3">
              {/* 分镜图片 */}
              <div className="aspect-video bg-gray-100 rounded-lg overflow-hidden relative group">
                {panel.imageUrl ? (
                  <>
                    <img
                      src={panel.imageUrl}
                      alt={`分镜 ${index + 1}`}
                      className="w-full h-full object-cover"
                    />
                    <div className="absolute top-2 left-2 bg-black bg-opacity-70 text-white text-sm px-2 py-1 rounded">
                      {index + 1}
                    </div>
                    <button
                      onClick={() => onRegeneratePanel(panel.id)}
                      disabled={panel.isGenerating}
                      className="absolute top-2 right-2 bg-blue-500 hover:bg-blue-600 text-white p-1 rounded opacity-0 group-hover:opacity-100 transition-opacity disabled:opacity-50"
                      title="重新生成"
                    >
                      {panel.isGenerating ? (
                        <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                      ) : (
                        <RefreshCw className="w-4 h-4" />
                      )}
                    </button>
                  </>
                ) : (
                  <div className="w-full h-full flex items-center justify-center text-gray-400">
                    图片生成中...
                  </div>
                )}
              </div>

              {/* 分镜描述 */}
              <div className="space-y-2">
                <h3 className="font-medium text-sm">分镜描述</h3>
                <p className="text-sm text-gray-600 bg-gray-50 p-2 rounded">
                  {panel.description}
                </p>

                {panel.dialogue && (
                  <>
                    <h3 className="font-medium text-sm">对话内容</h3>
                    <div className="bg-blue-50 border-l-4 border-blue-400 p-2 rounded">
                      <p className="text-sm italic">"{panel.dialogue}"</p>
                    </div>
                  </>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* 故事大纲回顾 */}
      <div className="card">
        <h2 className="text-xl font-semibold mb-4">原始故事大纲</h2>
        <div className="bg-gray-50 p-4 rounded-lg">
          <p className="text-gray-700 whitespace-pre-wrap">{project.storyOutline}</p>
        </div>
      </div>
    </div>
  )
}
