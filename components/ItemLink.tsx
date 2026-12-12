import Image from "next/image";

const QUALITY = ["poor", "common", "uncommon", "rare", "epic", "legendary", "artifact", "heirloom"];

/** Item name linked to its Umbral Market page, as the data terms require. */
export function ItemLink({
  id,
  name,
  icon,
  quality = 1,
}: {
  id: number;
  name: string;
  icon?: string;
  quality?: number;
}) {
  return (
    <a
      className={`item-link q-${QUALITY[quality] ?? "common"}`}
      href={`https://umbralmarket.com/forever/item/${id}`}
      target="_blank"
      rel="noopener noreferrer"
    >
      {icon ? (
        <Image
          className="item-icon"
          src={`https://wow.zamimg.com/images/wow/icons/medium/${icon}.jpg`}
          alt=""
          width={28}
          height={28}
          unoptimized
        />
      ) : (
        <span className="item-icon item-icon-blank" />
      )}
      <span>{name}</span>
    </a>
  );
}
