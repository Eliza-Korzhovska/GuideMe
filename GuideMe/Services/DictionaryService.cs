using System.Text;
using System.Text.Encodings.Web;
using System.Text.Json;
using GuideMe.Models;

namespace GuideMe.Services;

public class DictionaryService
{
    private readonly string _filePath;
    private readonly JsonSerializerOptions _jsonOptions;

    public DictionaryService(IWebHostEnvironment env)
    {
        _filePath = Path.Combine(env.ContentRootPath, "Data", "dictionaries.json");
        _jsonOptions = new JsonSerializerOptions
        {
            PropertyNamingPolicy = JsonNamingPolicy.CamelCase,
            PropertyNameCaseInsensitive = true,
            Encoder = JavaScriptEncoder.UnsafeRelaxedJsonEscaping
        };
    }

    public DictionariesData GetDictionaries()
    {
        if (!File.Exists(_filePath))
        {
            return new DictionariesData();
        }

        try
        {
            var json = File.ReadAllText(_filePath, Encoding.UTF8);
            if (string.IsNullOrWhiteSpace(json))
            {
                return new DictionariesData();
            }

            var data = JsonSerializer.Deserialize<DictionariesData>(json, _jsonOptions);
            if (data is null)
            {
                return new DictionariesData();
            }

            data.Districts ??= [];
            data.Categories ??= [];
            foreach (var category in data.Categories)
            {
                category.SubCategories ??= [];
            }

            return data;
        }
        catch (JsonException)
        {
            return new DictionariesData();
        }
    }
}
