'use server'

import OpenAI from 'openai'
import type { ComicPanel } from '@/types'
// 初始化OpenAI客户端，使用自定义 httpAgent 配置代理
const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY || '',
  baseURL: process.env.OPENAI_BASE_URL || 'https://api.openai.com/v1',
  httpAgent: createProxyAgent(),
})

// 创建支持代理的 HTTP Agent
function createProxyAgent() {
  const proxyUrl = process.env.HTTPS_PROXY || process.env.HTTP_PROXY
  if (!proxyUrl) {
    return undefined
  }

  try {
    const { HttpsProxyAgent } = require('https-proxy-agent')
    console.log('[代理配置] OpenAI 请求将通过代理:', proxyUrl)
    return new HttpsProxyAgent(proxyUrl)
  } catch (e) {
    console.warn('[代理配置] https-proxy-agent 未安装,代理将不可用')
    return undefined
  }
}

export interface PanelScript {
  description: string
  dialogue: string
  visualElements: string[]
}

/**
 * 分析故事大纲并生成分镜脚本
 */
export async function generateComicScript(storyOutline: string): Promise<PanelScript[]> {
  try {
    const prompt = `请根据以下故事大纲，生成10-15个日漫风格的漫画分镜脚本。

要求：
1. 每个分镜包含详细的视觉描述（适合AI图像生成）
2. 包含对话内容（如果适用）
3. 突出日漫风格元素：大眼睛、夸张表情、动态姿势等
4. 分镜数量控制在10-15个
5. 故事发展要连贯，有起承转合

故事大纲：
${storyOutline}

请以JSON格式返回，格式如下：
[
  {
    "description": "分镜的详细视觉描述",
    "dialogue": "对话内容（如果有的话）",
    "visualElements": ["关键视觉元素1", "关键视觉元素2"]
  }
]

只返回JSON数组，不要其他说明文字。`

    const response = await openai.chat.completions.create({
      model: 'glm-4',
      messages: [
        {
          role: 'system',
          content: '你是一个专业的漫画编剧，擅长将故事分解为视觉分镜。你会生成详细的视觉描述，帮助AI生成精美的日漫风格图片。'
        },
        {
          role: 'user',
          content: prompt
        }
      ],
      temperature: 0.7,
      max_tokens: 2000
    })

    const content = response.choices[0]?.message?.content
    if (!content) {
      throw new Error('AI响应为空')
    }

    // 清理可能的markdown代码块标记
    let cleanContent = content.trim()
    if (cleanContent.startsWith('```json')) {
      cleanContent = cleanContent.replace(/^```json\n?/, '').replace(/\n?```$/, '')
    } else if (cleanContent.startsWith('```')) {
      cleanContent = cleanContent.replace(/^```\n?/, '').replace(/\n?```$/, '')
    }

    // 解析JSON响应
    const scripts: PanelScript[] = JSON.parse(cleanContent.trim())

    // 确保返回10-15个分镜
    if (scripts.length < 10) {
      throw new Error('生成的脚本分镜数量不足')
    }

    return scripts.slice(0, 15) // 限制最大15个

  } catch (error) {
    console.error('生成漫画脚本失败，切换为本地演示脚本:', error)

    // 返回本地演示脚本，避免抛错导致页面红屏
    const demoCount = 12
    const demoScripts: PanelScript[] = []
    for (let i = 0; i < demoCount; i++) {
      demoScripts.push({
        description: `第${i + 1}幕：演示脚本。场景描述：主角在城市街头，日漫风格，清晰线稿与鲜艳配色，动态构图与表现力。`,
        dialogue: `演示对白 ${i + 1}`,
        visualElements: [
          'anime style', 'clean line art', 'dynamic pose', 'vibrant colors'
        ]
      })
    }
    return demoScripts
  }
}

/**
 * 生成单个分镜的图像
 */
export async function generateComicPanel(panelScript: PanelScript): Promise<string> {
  try {
    // 构建专门的日漫风格提示词
    const basePrompt = `Create a high-quality anime/manga style illustration`

    const styleElements = [
      'anime style',
      'manga art',
      'detailed character designs',
      'expressive faces',
      'dynamic poses',
      'clean line art',
      'vibrant colors',
      'professional manga artwork'
    ]

    const sceneDescription = panelScript.description.replace(/第\d+幕[：:]/, '').trim()

    const visualPrompt = panelScript.visualElements.length > 0
      ? panelScript.visualElements.join(', ')
      : 'detailed background, atmospheric lighting'

    const fullPrompt = `${basePrompt} of: ${sceneDescription}. Style: ${styleElements.join(', ')}. Additional elements: ${visualPrompt}. High resolution, masterpiece quality, best quality, very detailed, sharp focus.`

    console.log('[图像生成] 提示词:', fullPrompt)

    // 检查是否配置了火山引擎
    const volcEnabled = process.env.VOLC_ACCESS_KEY_ID && process.env.VOLC_SECRET_ACCESS_KEY
    
    if (!volcEnabled) {
      console.log('⚠️ 火山引擎未配置，图像生成功能不可用')
      throw new Error('图像生成需要配置火山引擎API，请查看配置指南')
    }

    // 使用火山引擎生成图像
    const { generateImageWithVolc } = require('./volc-image-service')
    const imageData = await generateImageWithVolc(fullPrompt, {
      width: 1024,
      height: 1024,
      num_images: 1,
      guidance_scale: 7.5,
      negative_prompt: 'low quality, blurry, distorted, bad anatomy, ugly'
    })

    return imageData

  } catch (error) {
    console.error('生成漫画分镜失败:', error)

    // 如果是API错误，提供更具体的错误信息
    if (error instanceof Error) {
      if (error.message.includes('content_policy_violation')) {
        throw new Error('内容可能违反AI服务的使用政策，请修改描述后重试')
      } else if (error.message.includes('insufficient_quota')) {
        throw new Error('API配额不足，请检查您的OpenAI账户余额')
      } else if (error.message.includes('invalid_api_key')) {
        throw new Error('API密钥无效，请检查您的OpenAI API密钥配置')
      }
    }

    throw new Error('生成漫画分镜失败，请稍后重试')
  }
}

/**
 * 将故事大纲转换为完整的漫画分镜
 */
export async function generateComicPanels(storyOutline: string): Promise<ComicPanel[]> {
  try {
    // 生成脚本
    const scripts = await generateComicScript(storyOutline)

    // 创建分镜对象
    const panels: ComicPanel[] = scripts.map((script, index) => ({
      id: `panel-${index}`,
      description: script.description,
      dialogue: script.dialogue,
      isGenerating: true
    }))

    // 逐个生成图片
    for (let i = 0; i < panels.length; i++) {
      try {
        const imageUrl = await generateComicPanel(scripts[i])
        panels[i].imageUrl = imageUrl
        panels[i].isGenerating = false
      } catch (error) {
        console.error(`生成分镜 ${i + 1} 失败:`, error)
        // 即使失败也要继续生成其他分镜
        panels[i].isGenerating = false
        panels[i].imageUrl = undefined
      }
    }

    return panels
  } catch (error) {
    console.error('AI服务调用失败 (通常是由于网络连接或API Key配置):', error instanceof Error ? error.message : error)
    // 返回空数组表示失败，由前端接管处理降级逻辑
    return []
  }
}
