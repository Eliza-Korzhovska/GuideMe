using System.Text;
using System.Text.Encodings.Web;
using System.Text.Json;
using GuideMe.Models;

namespace GuideMe.Services;

public class ServicesRepository
{
    private const string DefaultOwnerId = "demo-user";
    private const int FreeImagesLimit = 2;
    private const int ProImagesLimit = 15;

    private readonly string _filePath;
    private readonly object _lock = new();
    private readonly JsonSerializerOptions _jsonOptions;

    private List<ServiceItem> _services = [];
    private DateTime? _lastLoadedWriteTimeUtc;

    public ServicesRepository(IWebHostEnvironment env)
    {
        _filePath = Path.Combine(env.ContentRootPath, "Data", "services.json");
        _jsonOptions = new JsonSerializerOptions
        {
            PropertyNamingPolicy = JsonNamingPolicy.CamelCase,
            PropertyNameCaseInsensitive = true,
            Encoder = JavaScriptEncoder.UnsafeRelaxedJsonEscaping,
            WriteIndented = true
        };
    }

    public List<ServiceItem> GetAll(ServiceFilterQuery filter)
    {
        lock (_lock)
        {
            EnsureLoadedUnsafe();

            IEnumerable<ServiceItem> query = _services;

            if (!string.IsNullOrWhiteSpace(filter.Search))
            {
                var term = filter.Search.Trim();
                query = query.Where(s =>
                    s.Title.Contains(term, StringComparison.OrdinalIgnoreCase) ||
                    s.BusinessName.Contains(term, StringComparison.OrdinalIgnoreCase) ||
                    s.Description.Contains(term, StringComparison.OrdinalIgnoreCase));
            }

            if (!string.IsNullOrWhiteSpace(filter.Category))
            {
                var category = filter.Category.Trim();
                query = query.Where(s => string.Equals(s.Category, category, StringComparison.OrdinalIgnoreCase));
            }

            if (!string.IsNullOrWhiteSpace(filter.SubCategory))
            {
                var subCategory = filter.SubCategory.Trim();
                query = query.Where(s => string.Equals(s.SubCategory, subCategory, StringComparison.OrdinalIgnoreCase));
            }

            if (!string.IsNullOrWhiteSpace(filter.District))
            {
                var district = filter.District.Trim();
                query = query.Where(s => string.Equals(s.District, district, StringComparison.OrdinalIgnoreCase));
            }

            if (!string.IsNullOrWhiteSpace(filter.OwnerId))
            {
                var ownerId = filter.OwnerId.Trim();
                query = query.Where(s => string.Equals(s.OwnerId, ownerId, StringComparison.OrdinalIgnoreCase));
            }

            if (filter.MaxPrice.HasValue)
            {
                query = query.Where(s => s.PriceFrom <= filter.MaxPrice.Value);
            }

            if (filter.HomeVisit == true)
            {
                query = query.Where(s => s.HomeVisit);
            }

            return query
                .OrderByDescending(s => s.IsPro)
                .ThenByDescending(s => s.Rating)
                .ThenByDescending(s => s.ReviewsCount)
                .Select(Clone)
                .ToList();
        }
    }

    public ServiceItem? GetByIdAndIncrementViews(string id)
    {
        lock (_lock)
        {
            EnsureLoadedUnsafe();

            var service = _services.FirstOrDefault(s => string.Equals(s.Id, id, StringComparison.OrdinalIgnoreCase));
            if (service is null)
            {
                return null;
            }

            service.ViewsCount++;
            SaveUnsafe();

            return Clone(service);
        }
    }

    public (ServiceItem? Service, string? Error) Create(CreateServiceRequest request)
    {
        lock (_lock)
        {
            EnsureLoadedUnsafe();

            var ownerId = string.IsNullOrWhiteSpace(request.OwnerId)
                ? DefaultOwnerId
                : request.OwnerId.Trim();

            if (!request.IsPro && _services.Any(s => string.Equals(s.OwnerId, ownerId, StringComparison.OrdinalIgnoreCase)))
            {
                return (null, "На безкоштовному тарифі можна розмістити лише 1 послугу. Перейдіть на тариф Pro для публікації додаткових послуг.");
            }

            var rawImages = request.Images ?? request.Photos ?? [];
            var images = rawImages
                .Where(p => !string.IsNullOrWhiteSpace(p))
                .Select(p => p.Trim())
                .ToList();

            if (!request.IsPro && images.Count > FreeImagesLimit)
            {
                images = images.Take(FreeImagesLimit).ToList();
            }
            else if (request.IsPro && images.Count > ProImagesLimit)
            {
                images = images.Take(ProImagesLimit).ToList();
            }

            var address = string.IsNullOrWhiteSpace(request.Address) ? null : request.Address.Trim();

            string? googleMapsUrl = null;
            SocialLinks? socialLinks = null;
            string? schedule = null;
            List<string> certificates = [];
            List<string> certificateImages = [];
            string? promoText = null;

            if (request.IsPro)
            {
                googleMapsUrl = string.IsNullOrWhiteSpace(request.GoogleMapsUrl)
                    ? (address is not null
                        ? $"https://www.google.com/maps/search/?api=1&query=Житомир,+{Uri.EscapeDataString(address)}"
                        : null)
                    : request.GoogleMapsUrl.Trim();

                if (request.SocialLinks is not null)
                {
                    var telegram = string.IsNullOrWhiteSpace(request.SocialLinks.Telegram) ? null : request.SocialLinks.Telegram.Trim();
                    var instagram = string.IsNullOrWhiteSpace(request.SocialLinks.Instagram) ? null : request.SocialLinks.Instagram.Trim();
                    var viber = string.IsNullOrWhiteSpace(request.SocialLinks.Viber) ? null : request.SocialLinks.Viber.Trim();

                    if (telegram is not null || instagram is not null || viber is not null)
                    {
                        socialLinks = new SocialLinks
                        {
                            Telegram = telegram,
                            Instagram = instagram,
                            Viber = viber
                        };
                    }
                }

                schedule = string.IsNullOrWhiteSpace(request.Schedule) ? null : request.Schedule.Trim();
                certificates = (request.Certificates ?? [])
                    .Where(c => !string.IsNullOrWhiteSpace(c))
                    .Select(c => c.Trim())
                    .ToList();
                certificateImages = (request.CertificateImages ?? [])
                    .Where(p => !string.IsNullOrWhiteSpace(p))
                    .Select(p => p.Trim())
                    .Take(ProImagesLimit)
                    .ToList();
                promoText = string.IsNullOrWhiteSpace(request.PromoText) ? null : request.PromoText.Trim();
            }

            var service = new ServiceItem
            {
                Id = GenerateUniqueIdUnsafe(),
                OwnerId = ownerId,
                BusinessName = request.BusinessName!.Trim(),
                Title = request.Title!.Trim(),
                Category = request.Category!.Trim(),
                SubCategory = request.SubCategory?.Trim() ?? string.Empty,
                District = request.District!.Trim(),
                Address = address,
                HomeVisit = request.HomeVisit,
                PriceFrom = request.PriceFrom,
                PriceTo = request.PriceTo,
                Phone = request.Phone?.Trim() ?? string.Empty,
                SocialLinks = socialLinks,
                Schedule = schedule,
                Description = request.Description?.Trim() ?? string.Empty,
                Images = images,
                Certificates = certificates,
                CertificateImages = certificateImages,
                GoogleMapsUrl = googleMapsUrl,
                PromoText = promoText,
                IsPro = request.IsPro,
                ViewsCount = 0,
                Rating = 0,
                ReviewsCount = 0,
                Reviews = []
            };

            _services.Add(service);
            SaveUnsafe();

            return (Clone(service), null);
        }
    }

    public bool Delete(string id)
    {
        lock (_lock)
        {
            EnsureLoadedUnsafe();

            var index = _services.FindIndex(s => string.Equals(s.Id, id, StringComparison.OrdinalIgnoreCase));
            if (index < 0)
            {
                return false;
            }

            _services.RemoveAt(index);
            SaveUnsafe();
            return true;
        }
    }

    public ServiceItem? AddReview(string serviceId, CreateReviewRequest request)
    {
        lock (_lock)
        {
            EnsureLoadedUnsafe();

            var service = _services.FirstOrDefault(s => string.Equals(s.Id, serviceId, StringComparison.OrdinalIgnoreCase));
            if (service is null)
            {
                return null;
            }

            service.Reviews ??= [];

            var review = new Review
            {
                Id = Guid.NewGuid().ToString("N")[..8],
                AuthorName = request.AuthorName!.Trim(),
                Rating = request.Rating,
                Comment = request.Comment!.Trim(),
                CreatedAt = DateTime.UtcNow.ToString("yyyy-MM-dd")
            };

            service.Reviews.Add(review);
            service.ReviewsCount = service.Reviews.Count;
            service.Rating = Math.Round(service.Reviews.Average(r => r.Rating), 1);

            SaveUnsafe();

            return Clone(service);
        }
    }

    private string GenerateUniqueIdUnsafe()
    {
        string id;
        do
        {
            id = Guid.NewGuid().ToString("N")[..8];
        } while (_services.Any(s => string.Equals(s.Id, id, StringComparison.OrdinalIgnoreCase)));

        return id;
    }

    private void EnsureLoadedUnsafe()
    {
        if (!File.Exists(_filePath))
        {
            _services = [];
            _lastLoadedWriteTimeUtc = null;
            return;
        }

        var writeTime = File.GetLastWriteTimeUtc(_filePath);
        if (_lastLoadedWriteTimeUtc == writeTime)
        {
            return;
        }

        try
        {
            var json = File.ReadAllText(_filePath, Encoding.UTF8);
            if (string.IsNullOrWhiteSpace(json))
            {
                _services = [];
            }
            else
            {
                using var document = JsonDocument.Parse(json);
                var root = document.RootElement;

                if (root.ValueKind == JsonValueKind.Array)
                {
                    _services = JsonSerializer.Deserialize<List<ServiceItem>>(json, _jsonOptions) ?? [];
                }
                else if (root.ValueKind == JsonValueKind.Object)
                {
                    List<ServiceItem>? loaded = null;
                    foreach (var prop in root.EnumerateObject())
                    {
                        if (string.Equals(prop.Name, "services", StringComparison.OrdinalIgnoreCase) &&
                            prop.Value.ValueKind == JsonValueKind.Array)
                        {
                            loaded = prop.Value.Deserialize<List<ServiceItem>>(_jsonOptions);
                            break;
                        }
                    }

                    _services = loaded ?? [];
                }
                else
                {
                    _services = [];
                }
            }

            foreach (var service in _services)
            {
                service.Images ??= [];
                service.Certificates ??= [];
                service.CertificateImages ??= [];
                service.Reviews ??= [];
            }
        }
        catch (JsonException)
        {
            _services = [];
        }

        _lastLoadedWriteTimeUtc = writeTime;
    }

    private void SaveUnsafe()
    {
        var directory = Path.GetDirectoryName(_filePath);
        if (!string.IsNullOrEmpty(directory))
        {
            Directory.CreateDirectory(directory);
        }

        var json = JsonSerializer.Serialize(_services, _jsonOptions);
        File.WriteAllText(_filePath, json, new UTF8Encoding(false));
        _lastLoadedWriteTimeUtc = File.GetLastWriteTimeUtc(_filePath);
    }

    private static ServiceItem Clone(ServiceItem source)
    {
        return new ServiceItem
        {
            Id = source.Id,
            OwnerId = source.OwnerId,
            BusinessName = source.BusinessName,
            Title = source.Title,
            Category = source.Category,
            SubCategory = source.SubCategory,
            District = source.District,
            Address = source.Address,
            HomeVisit = source.HomeVisit,
            PriceFrom = source.PriceFrom,
            PriceTo = source.PriceTo,
            Phone = source.Phone,
            SocialLinks = source.SocialLinks is null
                ? null
                : new SocialLinks
                {
                    Telegram = source.SocialLinks.Telegram,
                    Instagram = source.SocialLinks.Instagram,
                    Viber = source.SocialLinks.Viber
                },
            Schedule = source.Schedule,
            Description = source.Description,
            Images = [.. (source.Images ?? [])],
            Certificates = [.. (source.Certificates ?? [])],
            CertificateImages = [.. (source.CertificateImages ?? [])],
            GoogleMapsUrl = source.GoogleMapsUrl,
            PromoText = source.PromoText,
            IsPro = source.IsPro,
            ViewsCount = source.ViewsCount,
            Rating = source.Rating,
            ReviewsCount = source.ReviewsCount,
            Reviews = (source.Reviews ?? []).Select(r => new Review
            {
                Id = r.Id,
                AuthorName = r.AuthorName,
                Rating = r.Rating,
                Comment = r.Comment,
                CreatedAt = r.CreatedAt
            }).ToList()
        };
    }
}
