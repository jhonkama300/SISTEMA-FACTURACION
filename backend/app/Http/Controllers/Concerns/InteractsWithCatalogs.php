<?php

namespace App\Http\Controllers\Concerns;

use App\Models\Usuario;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Http\Resources\Json\JsonResource;
use Illuminate\Support\Facades\DB;

trait InteractsWithCatalogs
{
    /**
     * @return array{model: class-string, searchable: list<string>, with?: list<string>, filters?: list<string>, sort?: string}
     */
    abstract protected function catalogConfig(): array;

    public function index(Request $request): AnonymousResourceCollection
    {
        $config = $this->catalogConfig();
        $model = $config['model'];

        $this->authorize('viewAny', $model);

        $query = $model::query();

        if (! empty($config['with'])) {
            $query->with($config['with']);
        }

        $term = trim((string) $request->input('q', ''));

        if ($term !== '') {
            $like = '%'.$term.'%';

            $query->where(function ($builder) use ($config, $like): void {
                foreach ($config['searchable'] as $index => $column) {
                    $method = $index === 0 ? 'where' : 'orWhere';
                    $builder->{$method}($column, 'like', $like);
                }
            });
        }

        foreach ($config['filters'] ?? [] as $param) {
            if ($request->filled($param)) {
                $query->where($param, (string) $request->input($param));
            }
        }

        $perPage = min(max((int) $request->input('per_page', 25), 1), 100);

        return JsonResource::collection(
            $query->orderBy($config['sort'] ?? 'nombre')->paginate($perPage)->withQueryString()
        );
    }

    public function showRecord(Model $record): JsonResource
    {
        $this->authorize('view', $record);

        $with = $this->catalogConfig()['with'] ?? [];

        return new JsonResource($record->load($with));
    }

    public function destroyRecord(Model $record): JsonResponse
    {
        $this->authorize('delete', $record);

        $record->delete();

        return response()->json(['message' => 'Registro eliminado.']);
    }

    protected function storeCatalog(Request $request): JsonResource
    {
        $config = $this->catalogConfig();
        $model = $config['model'];

        $this->authorize('create', $model);

        $data = $request->validated();

        $this->stampActor($model, $data, true);

        $record = DB::transaction(function () use ($model, $data): Model {
            $record = $model::query()->create($data);

            $snapshots = $this->snapshots($record, $data);

            if ($snapshots !== []) {
                $record->forceFill($snapshots)->save();
            }

            return $record;
        });

        return new JsonResource($record->load($config['with'] ?? []));
    }

    protected function updateCatalog(Request $request, Model $record): JsonResource
    {
        $config = $this->catalogConfig();

        $this->authorize('update', $record);

        $data = $request->validated();

        $this->stampActor($record::class, $data, false);

        DB::transaction(function () use ($record, $data): void {
            $record->fill($data)->save();

            $snapshots = $this->snapshots($record, $data);

            if ($snapshots !== []) {
                $record->forceFill($snapshots)->save();
            }
        });

        return new JsonResource($record->load($config['with'] ?? []));
    }

    /**
     * @return array<string, mixed>
     */
    protected function snapshots(Model $record, array $data): array
    {
        return [];
    }

    private function stampActor(string $model, array &$data, bool $creating): void
    {
        $fillable = (new $model)->getFillable();
        $actor = auth()->user();

        if ($actor instanceof Usuario) {
            if ($creating && in_array('created_by', $fillable, true)) {
                $data['created_by'] = $actor->nombre;
            }

            if (in_array('updated_by', $fillable, true)) {
                $data['updated_by'] = $actor->nombre;
            }
        }
    }
}
