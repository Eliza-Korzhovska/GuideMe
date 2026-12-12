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
        var scenarios = new Dictionary<string, DocScenario>(data.Scenarios, StringComparer.OrdinalIgnoreCase);

        return data.Categories.Select(category => new DocCategoryDto
        {
            Id = category.Id,
            Title = category.Title,
            Description = category.Description,
            IsActive = category.IsActive,
            Items = (category.Items ?? []).Select(item =>
            {
                scenarios.TryGetValue(item.Id, out var scenario);
                return new DocScenarioDto
                {
                    Id = item.Id,
                    Title = item.Title,
                    Description = item.Description,
                    IsActive = item.IsActive,
                    Questions = scenario?.Questions ?? []
                };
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
        var scenarios = new Dictionary<string, DocScenario>(data.Scenarios, StringComparer.OrdinalIgnoreCase);
        if (!scenarios.TryGetValue(request.ScenarioId.Trim(), out var scenario))
        {
            return null;
        }

        if (scenario.Routes is null || scenario.Routes.Count == 0)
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

        var routes = new Dictionary<string, DocRoute>(scenario.Routes, StringComparer.OrdinalIgnoreCase);
        DocRoute? baseRoute = null;

        if (!string.IsNullOrWhiteSpace(scenario.RouteKeyQuestionId) &&
            answers.TryGetValue(scenario.RouteKeyQuestionId.Trim(), out var routeKey) &&
            routes.TryGetValue(routeKey, out var matchedRoute))
        {
            baseRoute = matchedRoute;
        }

        baseRoute ??= scenario.Routes.Values.FirstOrDefault();
        if (baseRoute is null)
        {
            return null;
        }

        var result = CloneRoute(baseRoute);
        ApplyModifiers(result, scenario, answers);

        return result;
    }

    private static void ApplyModifiers(
        DocRoute route,
        DocScenario scenario,
        Dictionary<string, string> answers)
    {
        if (scenario.Modifiers is null || scenario.Modifiers.Count == 0 || answers.Count == 0)
        {
            return;
        }

        var modifiers = new Dictionary<string, RouteModifier>(scenario.Modifiers, StringComparer.OrdinalIgnoreCase);
        var orderedQuestionIds = new List<string>();
        var seen = new HashSet<string>(StringComparer.OrdinalIgnoreCase);

        foreach (var question in scenario.Questions ?? [])
        {
            if (!string.IsNullOrWhiteSpace(question.Id) && seen.Add(question.Id))
            {
                orderedQuestionIds.Add(question.Id);
            }
        }

        foreach (var key in answers.Keys)
        {
            if (seen.Add(key))
            {
                orderedQuestionIds.Add(key);
            }
        }

        foreach (var questionId in orderedQuestionIds)
        {
            if (!answers.TryGetValue(questionId, out var answerValue))
            {
                continue;
            }

            var modifierKey = $"{questionId}:{answerValue}";
            if (!modifiers.TryGetValue(modifierKey, out var modifier))
            {
                continue;
            }

            if (!string.IsNullOrWhiteSpace(modifier.StatusAppend))
            {
                var append = modifier.StatusAppend.Trim();
                route.StatusText = string.IsNullOrWhiteSpace(route.StatusText)
                    ? append
                    : $"{route.StatusText.TrimEnd()} {append}";
            }

            if (modifier.ExtraSteps is { Count: > 0 })
            {
                route.Steps.AddRange(modifier.ExtraSteps.Where(s => !string.IsNullOrWhiteSpace(s)));
            }

            if (modifier.ExtraDocuments is { Count: > 0 })
            {
                route.Documents.AddRange(modifier.ExtraDocuments.Where(d => !string.IsNullOrWhiteSpace(d)));
            }

            if (modifier.ExtraMistakes is { Count: > 0 })
            {
                route.Mistakes.AddRange(modifier.ExtraMistakes.Where(m => !string.IsNullOrWhiteSpace(m)));
            }
        }
    }

    private static DocRoute CloneRoute(DocRoute source)
    {
        return new DocRoute
        {
            Title = source.Title,
            StatusText = source.StatusText,
            Disclaimer = source.Disclaimer,
            Steps = [.. (source.Steps ?? [])],
            Documents = [.. (source.Documents ?? [])],
            Locations = (source.Locations ?? []).Select(l => new DocLocation
            {
                Name = l.Name,
                Address = l.Address,
                Hours = l.Hours,
                MapUrl = l.MapUrl
            }).ToList(),
            Mistakes = [.. (source.Mistakes ?? [])],
            Sources = (source.Sources ?? []).Select(s => new DocSource
            {
                Title = s.Title,
                Url = s.Url
            }).ToList(),
            BridgeToBusiness = source.BridgeToBusiness,
            BridgeText = source.BridgeText
        };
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
            data.Scenarios ??= [];
            return data;
        }
        catch (JsonException)
        {
            return new DocsData();
        }
    }
}
