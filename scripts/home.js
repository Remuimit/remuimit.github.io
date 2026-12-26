const { createReadStream, readdirSync } = require('node:fs');
const { join } = require('node:path');

// 让 Hexo 预览和 public 构建复用 GitHub Pages 根目录中的资源。
hexo.extend.generator.register('home', function () {
  const root = this.base_dir;
  const assets = ['assets', 'huanggua', 'christmas'].flatMap(directory =>
    readdirSync(join(root, directory)).map(name => directory + '/' + name)
  );

  return [
    { path: 'index.html', layout: 'index' },
    ...['CNAME', ...assets].map(path => ({
      path,
      data: () => createReadStream(join(root, path))
    }))
  ];
});
