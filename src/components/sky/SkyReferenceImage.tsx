import { imageSource, imageUrl, SKY_IMAGES } from '../../domain/sky/imagery';
export function SkyReferenceImage({
  id,
  featured = false,
  onExplore,
}: {
  id: string;
  featured?: boolean;
  onExplore?: () => void;
}) {
  const image = SKY_IMAGES[id];
  if (!image) return null;
  return (
    <figure
      className={
        featured ? 'sky-reference-image featured' : 'sky-reference-image'
      }
    >
      {featured ? (
        <button
          className="sky-image-explore"
          onClick={onExplore}
        >
          <img
            src={imageUrl(id)}
            width={image.width}
            height={image.height}
            alt={image.description}
          />
          <span className="sky-image-feature-label">深空精选 · M51</span>
          <strong>涡状星系</strong>
          <span className="sky-image-cta">开始探索 ↗</span>
        </button>
      ) : (
        <a
          href={imageSource(id)}
          target="_blank"
          rel="noreferrer"
          className="sky-image-link"
        >
          <img
            src={imageUrl(id)}
            width={image.width}
            height={image.height}
            alt={image.description}
            loading="lazy"
          />
          <span>观测影像 · 查看原图 ↗</span>
        </a>
      )}
      <figcaption>
        <span>参考观测图 · 非模拟所见</span>
        <a
          href={imageSource(id)}
          target="_blank"
          rel="noreferrer"
        >
          {image.credit}
        </a>
        <span>
          {' · '}
          <a
            href="https://creativecommons.org/licenses/by/4.0/"
            target="_blank"
            rel="noreferrer"
          >
            CC BY 4.0
          </a>
          {` · WebP 缩放${featured ? '，预览裁切' : ''}`}
        </span>
      </figcaption>
    </figure>
  );
}
