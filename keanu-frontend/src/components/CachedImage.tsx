import React from "react";

interface CachedImageProps extends React.ImgHTMLAttributes<HTMLImageElement> {
    src: string;
    alt: string;
    className?: string;
}

export const CachedImage: React.FC<CachedImageProps> = React.memo(({ src, alt, className, ...props }) => {
    return (
        <img
            src={src}
            alt={alt}
            className={className}
            loading="lazy" // Native browser lazy-loading
            {...props}
        />
    );
});
