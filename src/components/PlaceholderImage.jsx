import { useState } from 'react';
import { ImagePlaceholder } from './Placeholder';

const PendingImage = ({ src, srcSet, onLoad, onError, ...props }) => {
  const [settled, setSettled] = useState(false);

  return (
    <>
      <img
        {...props}
        src={src}
        srcSet={srcSet}
        onLoad={(event) => {
          setSettled(true);
          onLoad?.(event);
        }}
        onError={(event) => {
          setSettled(true);
          onError?.(event);
        }}
      />
      {!settled && (src || srcSet) && <ImagePlaceholder />}
    </>
  );
};

// El contenedor de la imagen reserva el espacio y posiciona el placeholder.
const PlaceholderImage = (props) => <PendingImage key={JSON.stringify([props.src, props.srcSet])} {...props} />;

export default PlaceholderImage;
