'use server'

import crypto from 'crypto'

/**
 * 火山引擎图像生成服务（基于官方API文档实现）
 * 文档：https://www.volcengine.com/docs
 * 
 * 这是一个异步任务API：
 * 1. 提交任务 (CVSync2AsyncSubmitTask) -> 获取 task_id
 * 2. 查询结果 (CVSync2AsyncGetResult) -> 轮询直到完成
 */

interface SubmitTaskResponse {
  code: number
  data?: {
    task_id: string
  }
  message: string
  request_id: string
}

interface QueryResultResponse {
  code: number
  data?: {
    binary_data_base64: string[] | null
    image_urls: string[] | null
    status: 'in_queue' | 'generating' | 'done' | 'not_found' | 'expired'
  }
  message: string
  request_id: string
}

/**
 * 生成火山引擎API签名（V4签名算法）
 */
function generateVolcSignature(
  method: string,
  uri: string,
  query: string,
  headers: Record<string, string>,
  body: string
): string {
  const accessKeyId = process.env.VOLC_ACCESS_KEY_ID || ''
  const secretKey = process.env.VOLC_SECRET_ACCESS_KEY || ''
  const region = process.env.VOLC_REGION || 'cn-north-1'
  const service = 'cv'

  // 1. 创建规范请求
  const sortedHeaders = Object.keys(headers).sort()
  const canonicalHeaders = sortedHeaders
    .map(key => `${key.toLowerCase()}:${headers[key].trim()}`)
    .join('\n') + '\n'
  
  const signedHeaders = sortedHeaders.map(key => key.toLowerCase()).join(';')
  
  const hashedPayload = crypto.createHash('sha256').update(body).digest('hex')
  
  const canonicalRequest = [
    method,
    uri,
    query,
    canonicalHeaders,
    signedHeaders,
    hashedPayload
  ].join('\n')

  // 2. 创建签名字符串
  const date = headers['X-Date']
  const dateShort = date.split('T')[0]
  const credentialScope = `${dateShort}/${region}/${service}/request`
  
  const hashedCanonicalRequest = crypto
    .createHash('sha256')
    .update(canonicalRequest)
    .digest('hex')
  
  const stringToSign = [
    'HMAC-SHA256',
    date,
    credentialScope,
    hashedCanonicalRequest
  ].join('\n')

  // 3. 计算签名
  const kDate = crypto.createHmac('sha256', secretKey).update(dateShort).digest()
  const kRegion = crypto.createHmac('sha256', kDate).update(region).digest()
  const kService = crypto.createHmac('sha256', kRegion).update(service).digest()
  const kSigning = crypto.createHmac('sha256', kService).update('request').digest()
  const signature = crypto.createHmac('sha256', kSigning).update(stringToSign).digest('hex')

  // 4. 返回Authorization header
  return `HMAC-SHA256 Credential=${accessKeyId}/${credentialScope}, SignedHeaders=${signedHeaders}, Signature=${signature}`
}

/**
 * 提交图像生成任务
 */
async function submitTask(prompt: string, options: any = {}): Promise<string> {
  const accessKeyId = process.env.VOLC_ACCESS_KEY_ID
  const secretKey = process.env.VOLC_SECRET_ACCESS_KEY

  if (!accessKeyId || !secretKey) {
    throw new Error('火山引擎API密钥未配置')
  }

  const host = 'visual.volcengineapi.com'
  const uri = '/'
  const query = 'Action=CVSync2AsyncSubmitTask&Version=2022-08-31'
  
  const body = JSON.stringify({
    req_key: 'high_aes_general_v30l_zt2i',
    prompt: prompt,
    width: options.width || 1024,
    height: options.height || 1024,
    seed: options.seed || -1,
    scale: options.scale || 2.5,
    use_pre_llm: options.use_pre_llm || false
  })

  // PHP示例使用：gmdate('Ymd\\THis\\Z')，格式如：20251209T073845Z
  const now = new Date()
  const timestamp = now.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '')
  const contentSha256 = crypto.createHash('sha256').update(body).digest('hex')
  
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    'Host': host,
    'X-Content-Sha256': contentSha256,
    'X-Date': timestamp
  }

  // 生成签名
  const authorization = generateVolcSignature('POST', uri, query, headers, body)
  headers['Authorization'] = authorization

  console.log('[火山引擎] 提交任务...')
  console.log('[火山引擎] 时间戳:', timestamp)
  console.log('[火山引擎] 提示词:', prompt.substring(0, 100))

  const response = await fetch(`https://${host}${uri}?${query}`, {
    method: 'POST',
    headers,
    body
  })

  console.log('[火山引擎] HTTP状态:', response.status)
  
  const responseText = await response.text()
  console.log('[火山引擎] 原始响应:', responseText.substring(0, 500))

  let result: SubmitTaskResponse
  try {
    result = JSON.parse(responseText)
  } catch (e) {
    throw new Error(`JSON解析失败: ${responseText}`)
  }

  if (result.code !== 10000 || !result.data?.task_id) {
    console.error('[火山引擎] 完整响应:', result)
    throw new Error(`提交任务失败: ${result.message} (code: ${result.code}, request_id: ${result.request_id})`)
  }

  console.log('[火山引擎] 任务已提交, task_id:', result.data.task_id)
  return result.data.task_id
}

/**
 * 查询任务结果
 */
async function queryResult(taskId: string, returnUrl: boolean = true): Promise<string[]> {
  const accessKeyId = process.env.VOLC_ACCESS_KEY_ID
  const secretKey = process.env.VOLC_SECRET_ACCESS_KEY

  if (!accessKeyId || !secretKey) {
    throw new Error('火山引擎API密钥未配置')
  }

  const host = 'visual.volcengineapi.com'
  const uri = '/'
  const query = 'Action=CVSync2AsyncGetResult&Version=2022-08-31'
  
  const reqJson = JSON.stringify({
    return_url: returnUrl,
    logo_info: {
      add_logo: false
    }
  })
  
  const body = JSON.stringify({
    req_key: 'high_aes_general_v30l_zt2i',
    task_id: taskId,
    req_json: reqJson
  })

  const now = new Date()
  const timestamp = now.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '')
  const contentSha256 = crypto.createHash('sha256').update(body).digest('hex')
  
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    'Host': host,
    'X-Content-Sha256': contentSha256,
    'X-Date': timestamp
  }

  const authorization = generateVolcSignature('POST', uri, query, headers, body)
  headers['Authorization'] = authorization

  const response = await fetch(`https://${host}${uri}?${query}`, {
    method: 'POST',
    headers,
    body
  })

  const result: QueryResultResponse = await response.json()

  if (result.code !== 10000) {
    throw new Error(`查询失败: ${result.message} (code: ${result.code})`)
  }

  if (!result.data) {
    throw new Error('查询结果为空')
  }

  // 检查任务状态
  const status = result.data.status
  
  if (status === 'in_queue' || status === 'generating') {
    throw new Error('TASK_PENDING') // 特殊错误，表示需要继续轮询
  }
  
  if (status === 'not_found') {
    throw new Error('任务未找到')
  }
  
  if (status === 'expired') {
    throw new Error('任务已过期')
  }

  // status === 'done'
  if (returnUrl && result.data.image_urls) {
    return result.data.image_urls
  }
  
  if (result.data.binary_data_base64) {
    return result.data.binary_data_base64.map(b64 => `data:image/png;base64,${b64}`)
  }

  throw new Error('未返回图像数据')
}

/**
 * 轮询查询任务结果
 */
async function pollResult(taskId: string, maxAttempts: number = 30): Promise<string[]> {
  for (let i = 0; i < maxAttempts; i++) {
    try {
      console.log(`[火山引擎] 查询结果 (${i + 1}/${maxAttempts})...`)
      const images = await queryResult(taskId, true)
      console.log('[火山引擎] 图像生成完成!')
      return images
    } catch (error) {
      if (error instanceof Error && error.message === 'TASK_PENDING') {
        // 任务仍在处理中，等待后重试
        await new Promise(resolve => setTimeout(resolve, 2000)) // 等待2秒
        continue
      }
      throw error
    }
  }
  
  throw new Error('查询超时，任务未完成')
}

/**
 * 生成图像（主入口函数）
 */
export async function generateImageWithVolc(
  prompt: string,
  options: any = {}
): Promise<string> {
  try {
    // 1. 提交任务
    const taskId = await submitTask(prompt, options)
    
    // 2. 轮询查询结果
    const imageUrls = await pollResult(taskId, 30)
    
    // 3. 下载第一张图片并转为base64
    if (imageUrls.length === 0) {
      throw new Error('未生成图像')
    }
    
    const imageUrl = imageUrls[0]
    console.log('[火山引擎] 下载图像:', imageUrl)
    
    const imageResponse = await fetch(imageUrl)
    if (!imageResponse.ok) {
      throw new Error(`下载图像失败: ${imageResponse.status}`)
    }
    
    const imageBuffer = await imageResponse.arrayBuffer()
    const base64 = Buffer.from(imageBuffer).toString('base64')
    
    return `data:image/jpeg;base64,${base64}`
    
  } catch (error) {
    console.error('[火山引擎] 错误:', error)
    throw error
  }
}

/**
 * 简化调用函数
 */
export async function generateImageSimple(prompt: string): Promise<string> {
  return await generateImageWithVolc(prompt, {
    width: 1024,
    height: 1024,
    scale: 2.5
  })
}