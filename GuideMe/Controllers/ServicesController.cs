using Microsoft.AspNetCore.Mvc;

namespace GuideMe.Controllers
{
    public class ServicesController : Controller
    {
        public IActionResult Index()
        {
            return View();
        }
    }
}
