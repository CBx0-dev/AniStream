import Image, {ImageProps} from "next/image";

import filmo from "./filmo.svg";

export function Filmo({className = 'inline-block w-full align-sub object-contain', ...props}: Partial<ImageProps>) {
    return (
        <Image
            src={filmo}
            alt="S.TO"
            className={className}
            {...props}
        />
    );
}
