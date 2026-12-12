using System.Text;
using System.Text.Encodings.Web;
using System.Text.Json;
using GuideMe.Models;

namespace GuideMe.Services;

public class DocsService
{
    private readonly string _filePath;
    private readonly JsonSerializerOptions _jsonOptions;

    public DocsService(IWebHostEnvironment env)
    {
        _filePath = Path.Combine(env.ContentRootPath, "Data", "docs.json");
        _jsonOptions = new JsonSerializerOptions
        {
            PropertyNamingPolicy = JsonNamingPolicy.CamelCase,
            PropertyNameCaseInsensitive = true,
            Encoder = JavaScriptEncoder.UnsafeRelaxedJsonEscaping
        };
    }

    public List<DocCategoryDto> GetCategories()
    {
        var data = LoadData();
        return data.Categories.Select(category => new DocCategoryDto
        {
            Id = category.Id,
            Title = category.Title,
            Description = category.Description,
            Items = (category.Items ?? []).Select(item => new DocScenarioDto
            {
                Id = item.Id,
                Title = item.Title,
                Description = item.Description,
                IsActive = item.IsActive,
                Questions = item.Questions ?? []
            }).ToList()
        }).ToList();
    }

    public DocRoute? ResolveRoute(DocRouteRequest request)
    {
        if (string.IsNullOrWhiteSpace(request.ScenarioId))
        {
            return null;
        }

        var data = LoadData();
        var scenario = data.Categories
            .SelectMany(c => c.Items ?? [])
            .FirstOrDefault(s => string.Equals(s.Id, request.ScenarioId.Trim(), StringComparison.OrdinalIgnoreCase));

        if (scenario is null)
        {
            return null;
        }

        var answers = new Dictionary<string, string>(StringComparer.OrdinalIgnoreCase);
        if (request.Answers is not null)
        {
            foreach (var pair in request.Answers)
            {
                if (!string.IsNullOrWhiteSpace(pair.Key) && pair.Value is not null)
                {
                    answers[pair.Key.Trim()] = pair.Value.Trim();
                }
            }
        }

        var routes = scenario.Routes ?? [];
        var matchingEntries = routes
            .Where(entry => entry.Conditions is { Count: > 0 } && MatchesAllConditions(entry.Conditions, answers))
            .ToList();

        var matched = matchingEntries
            .OrderByDescending(entry => entry.Conditions.Count == answers.Count)
            .ThenByDescending(entry => entry.Conditions.Count)
            .FirstOrDefault();

        if (matched is not null)
        {
            return matched.Route;
        }

        return scenario.DefaultRoute
            ?? routes.FirstOrDefault(r => r.IsDefault)?.Route
            ?? routes.FirstOrDefault(r => r.Conditions is null || r.Conditions.Count == 0)?.Route
            ?? routes.FirstOrDefault()?.Route;
    }

    private static bool MatchesAllConditions(Dictionary<string, string> conditions, Dictionary<string, string> answers)
    {
        foreach (var condition in conditions)
        {
            if (!answers.TryGetValue(condition.Key.Trim(), out var answerValue))
            {
                return false;
            }

            if (!string.Equals(answerValue, condition.Value?.Trim(), StringComparison.OrdinalIgnoreCase))
            {
                return false;
            }
        }

        return true;
    }

    private DocsData LoadData()
    {
        if (!File.Exists(_filePath))
        {
            return new DocsData();
        }

        try
        {
            var json = File.ReadAllText(_filePath, Encoding.UTF8);
            if (string.IsNullOrWhiteSpace(json))
            {
                return new DocsData();
            }

            var data = JsonSerializer.Deserialize<DocsData>(json, _jsonOptions);
            if (data is null)
            {
                return new DocsData();
            }

            data.Categories ??= [];
            return data;
        }
        catch (JsonException)
        {
            return new DocsData();
        }
    }
}
