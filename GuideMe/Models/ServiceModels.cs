using System.Text.Json.Serialization;

namespace GuideMe.Models;

public class SocialLinks
{
    [JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)]
    public string? Telegram { get; set; }

    [JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)]
    public string? Instagram { get; set; }

    [JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)]
    public string? Viber { get; set; }
}

public class ServiceItem
{
    public string Id { get; set; } = string.Empty;
    public string OwnerId { get; set; } = string.Empty;
    public string BusinessName { get; set; } = string.Empty;
    public string Title { get; set; } = string.Empty;
    public string Category { get; set; } = string.Empty;
    public string SubCategory { get; set; } = string.Empty;
    public string District { get; set; } = string.Empty;
    public string? Address { get; set; }
    public bool HomeVisit { get; set; }
    public decimal PriceFrom { get; set; }
    public decimal? PriceTo { get; set; }
    public string Phone { get; set; } = string.Empty;
    public SocialLinks? SocialLinks { get; set; }
    public string? Schedule { get; set; }
    public string Description { get; set; } = string.Empty;
    public List<string> Images { get; set; } = [];
    public List<string> Certificates { get; set; } = [];
    public List<string> CertificateImages { get; set; } = [];
    public string? GoogleMapsUrl { get; set; }
    public string? PromoText { get; set; }
    public bool IsPro { get; set; }
    public int ViewsCount { get; set; }
    public double Rating { get; set; }
    public int ReviewsCount { get; set; }
    public List<Review> Reviews { get; set; } = [];
}

public class CreateServiceRequest
{
    public string? OwnerId { get; set; }
    public string? BusinessName { get; set; }
    public string? Title { get; set; }
    public string? Category { get; set; }
    public string? SubCategory { get; set; }
    public string? District { get; set; }
    public string? Address { get; set; }
    public bool HomeVisit { get; set; }
    public decimal PriceFrom { get; set; }
    public decimal? PriceTo { get; set; }
    public string? Phone { get; set; }
    public string? Description { get; set; }
    public List<string>? Images { get; set; }
    public List<string>? Photos { get; set; }
    public bool IsPro { get; set; }
    public string? GoogleMapsUrl { get; set; }
    public SocialLinks? SocialLinks { get; set; }
    public string? Schedule { get; set; }
    public List<string>? Certificates { get; set; }
    public List<string>? CertificateImages { get; set; }
    public string? PromoText { get; set; }
}

public class ServiceFilterQuery
{
    public string? Search { get; set; }
    public string? Category { get; set; }
    public string? SubCategory { get; set; }
    public string? District { get; set; }
    public decimal? MaxPrice { get; set; }
    public bool? HomeVisit { get; set; }
    public string? OwnerId { get; set; }
}
