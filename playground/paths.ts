export function examplePath(id: string) {
  if (id === 'approval' || id === 'performance') return '/cases/' + id
  const lesson = /^learn-(\d+)-(\d+)$/.exec(id)
  if (lesson) return `/learn/${lesson[1]}/${lesson[2]}`
  return '/examples/' + encodeURIComponent(id)
}

// * 旧地址的查询参数在 # 外，分享内容则占用了整个片段。先迁移再初始化路由。
export function migrateLink(url: URL) {
  const example = url.searchParams.get('example')
  const shared = url.hash.startsWith('#code=')
  if (example === null && !shared) return
  url.searchParams.delete('example')
  if (!url.hash || shared) {
    const query = shared ? '?code=' + encodeURIComponent(url.hash.slice(6)) : ''
    url.hash = '#' + examplePath(example || 'basic') + query
  }
  return url
}
