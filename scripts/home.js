const { createReadStream, readdirSync, readFileSync } = require('node:fs');
const { join } = require('node:path');

// 让 Hexo 预览和 public 构建复用 GitHub Pages 根目录中的资源。
hexo.extend.generator.register('home', function () {
  const root = this.base_dir;
  const assets = ['assets', 'huanggua', 'christmas'].flatMap(directory =>
    readdirSync(join(root, directory)).map(name => directory + '/' + name)
  );

  return [
    {
      path: 'index.html',
      layout: 'index',
      // 首页的小段样式和交互随 HTML 一起发送，避免等两次额外请求。
      data: {
        homeStyle: readFileSync(join(root, 'assets/home.css'), 'utf8'),
        homeScript: readFileSync(join(root, 'assets/home.js'), 'utf8')
      }
    },
    ...['CNAME', ...assets].map(path => ({
      path,
      data: () => createReadStream(join(root, path))
    }))
  ];
});
