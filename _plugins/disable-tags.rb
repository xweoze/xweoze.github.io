# Keep front matter intact on disk. Chirpy reads these tags for post links,
# trending tags and related posts even when tag archives are disabled.
Jekyll::Hooks.register :site, :post_read do |site|
  site.posts.docs.each { |post| post.data['tags'] = [] }
end
