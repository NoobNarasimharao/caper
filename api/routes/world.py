"""World regions and enemy archetype endpoints."""

from __future__ import annotations

from fastapi import APIRouter, Depends, Request

from api.state import AppServices

router = APIRouter(prefix="/api", tags=["world"])


def _get_services(request: Request) -> AppServices:
    return request.app.state.services


@router.get("/world/regions")
def list_regions(services: AppServices = Depends(_get_services)) -> list[dict[str, object]]:
    out: list[dict[str, object]] = []
    for r in services.regions.all():
        out.append(
            {
                "region_id": r.region_id,
                "display_name": r.display_name,
                "environment_type": r.environment_type,
                "terrain": {
                    "foliage_density": r.terrain.foliage_density,
                    "elevation_variance": r.terrain.elevation_variance,
                    "chokepoint_factor": r.terrain.chokepoint_factor,
                    "visibility": r.terrain.visibility,
                    "cover_density": r.terrain.cover_density,
                },
                "available_factions": list(r.available_factions),
                "allowed_archetypes": list(r.allowed_archetypes),
                "min_enemies": r.min_enemies,
                "max_enemies": r.max_enemies,
                "min_difficulty": r.min_difficulty,
                "max_difficulty": r.max_difficulty,
                "archetype_caps": dict(r.archetype_caps),
                "preferred_archetypes": list(r.preferred_archetypes),
                "allow_mixed_factions": r.allow_mixed_factions,
                "spawn_zones": [
                    {
                        "zone_id": z.zone_id,
                        "label": z.label,
                        "center": list(z.center),
                        "radius": z.radius,
                        "max_spawn_points": z.max_spawn_points,
                    }
                    for z in r.spawn_zones
                ],
            }
        )
    return out


@router.get("/enemies/archetypes")
def list_archetypes(services: AppServices = Depends(_get_services)) -> list[dict[str, object]]:
    return [arch.to_dict() for arch in services.library.all()]
